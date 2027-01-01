"""Trains the three learning brains (DQN, PPO, Q-Learning) and saves them for play.py.

Every episode starts the ghost and the noise on random free tiles, so the brains learn
to walk to a sound anywhere on the map instead of to one fixed corner.
"""
import random

import numpy as np
import torch
import torch.nn.functional as F
import torch.optim as optim

from environment import HorrorEnvironment
from model import GhostDQN, GhostPPO, GhostQLearning

SEED = 7
GAMMA = 0.95
MOVES = np.array([(0, -1), (0, 1), (-1, 0), (1, 0)])  # Up, Down, Left, Right
WALLS = HorrorEnvironment().walls
SIZE = HorrorEnvironment().grid_size
BLOCKED = np.zeros((SIZE, SIZE), dtype=bool)
for wx, wy in WALLS:
    BLOCKED[wx, wy] = True
FREE = np.argwhere(~BLOCKED)


class BatchHunt:
    """Many copies of the hunt stepped together, which keeps CPU training short."""

    def __init__(self, n, rng):
        self.n, self.rng = n, rng
        self.ghost, self.noise = np.zeros((n, 2), int), np.zeros((n, 2), int)
        self.loud, self.age = np.zeros(n, np.float32), np.zeros(n, int)
        self._respawn(np.ones(n, bool))

    def _respawn(self, mask):
        k = int(mask.sum())
        self.ghost[mask] = FREE[self.rng.integers(len(FREE), size=k)]
        self.noise[mask] = FREE[self.rng.integers(len(FREE), size=k)]
        self.loud[mask] = self.rng.random(k)
        self.age[mask] = 0

    def state(self):
        return np.concatenate([self.ghost, self.noise, self.loud[:, None]], 1).astype(np.float32)

    def step(self, actions):
        target = self.ghost + MOVES[actions]
        inside = ((target >= 0) & (target < SIZE)).all(1)
        ok = inside.copy()
        ok[inside] = ~BLOCKED[target[inside, 0], target[inside, 1]]
        self.ghost[ok] = target[ok]
        caught = (self.ghost == self.noise).all(1)
        reward = np.where(caught, 1.0, np.where(ok, -0.02, -0.1)).astype(np.float32)
        next_state = self.state()
        self.age += 1
        reset = caught | (self.age >= 50)
        if reset.any():
            self._respawn(reset)
        return next_state, reward, caught, reset


def success_rate(choose):
    """Share of every ghost/noise pair that ends in a catch within 40 greedy steps."""
    ghost = np.repeat(FREE, len(FREE), 0)
    noise = np.tile(FREE, (len(FREE), 1))
    done = (ghost == noise).all(1)
    for _ in range(40):
        state = np.concatenate([ghost, noise, np.full((len(ghost), 1), 0.5)], 1).astype(np.float32)
        target = ghost + MOVES[choose(state)]
        inside = ((target >= 0) & (target < SIZE)).all(1)
        ok = inside.copy()
        ok[inside] = ~BLOCKED[target[inside, 0], target[inside, 1]]
        ok &= ~done
        ghost[ok] = target[ok]
        done |= (ghost == noise).all(1)
    return done.mean()


def greedy(net):
    def choose(state):
        with torch.no_grad():
            out = net(torch.from_numpy(state))
        return (out[0] if isinstance(out, tuple) else out).argmax(1).numpy()

    return choose


def train_dqn(hidden=128, updates=40000, envs=128, batch=512):
    rng = np.random.default_rng(SEED)
    net, target = GhostDQN(hidden_size=hidden), GhostDQN(hidden_size=hidden)
    target.load_state_dict(net.state_dict())
    opt = optim.Adam(net.parameters(), lr=1e-3)
    schedule = optim.lr_scheduler.CosineAnnealingLR(opt, updates, 1e-5)
    world, cap, size, head = BatchHunt(envs, rng), 200_000, 0, 0
    S, S2 = np.zeros((cap, 5), np.float32), np.zeros((cap, 5), np.float32)
    A, R, D = np.zeros(cap, np.int64), np.zeros(cap, np.float32), np.zeros(cap, np.float32)
    best, best_state = -1, None
    for step in range(updates):
        epsilon = max(0.1, 1.0 - step / (updates * 0.4))
        state = world.state()
        action = greedy(net)(state)
        explore = rng.random(envs) < epsilon
        action[explore] = rng.integers(4, size=int(explore.sum()))
        next_state, reward, caught, _ = world.step(action)
        slots = (head + np.arange(envs)) % cap
        S[slots], A[slots], R[slots], S2[slots], D[slots] = state, action, reward, next_state, caught
        head, size = (head + envs) % cap, min(cap, size + envs)

        pick = rng.integers(size, size=batch)
        with torch.no_grad():  # Double DQN target
            choice = net(torch.from_numpy(S2[pick])).argmax(1, keepdim=True)
            future = target(torch.from_numpy(S2[pick])).gather(1, choice).squeeze(1)
            goal = torch.from_numpy(R[pick]) + GAMMA * future * (1 - torch.from_numpy(D[pick]))
        value = net(torch.from_numpy(S[pick])).gather(1, torch.from_numpy(A[pick])[:, None]).squeeze(1)
        loss = F.smooth_l1_loss(value, goal)
        opt.zero_grad(); loss.backward(); opt.step(); schedule.step()
        if step % 250 == 0:
            target.load_state_dict(net.state_dict())
        if (step + 1) % (updates // 12) == 0:
            rate = success_rate(greedy(net))
            print(f"DQN  {step + 1}/{updates} | catches from {rate:.1%} of positions")
            if rate > best:
                best, best_state = rate, {k: v.clone() for k, v in net.state_dict().items()}
    net.load_state_dict(best_state)
    return net, best


def train_ppo(hidden=128, rounds=1500, envs=256, horizon=32, epochs=4):
    rng = np.random.default_rng(SEED)
    net = GhostPPO(hidden_size=hidden)
    opt = optim.Adam(net.parameters(), lr=1e-3)
    schedule = optim.lr_scheduler.CosineAnnealingLR(opt, rounds, 5e-5)
    world, best, best_state = BatchHunt(envs, rng), -1, None
    for r in range(rounds):
        S, A, L, R, V, D = [], [], [], [], [], []
        for _ in range(horizon):
            state = torch.from_numpy(world.state())
            with torch.no_grad():
                probs, value = net(state)
                dist = torch.distributions.Categorical(probs)
                action = dist.sample()
            _, reward, _, reset = world.step(action.numpy())
            S.append(state); A.append(action); L.append(dist.log_prob(action))
            R.append(torch.from_numpy(reward)); V.append(value.squeeze(1)); D.append(torch.from_numpy(reset).float())
        with torch.no_grad():
            last = net(torch.from_numpy(world.state()))[1].squeeze(1)
        advantage, running = [None] * horizon, torch.zeros(envs)
        for t in reversed(range(horizon)):
            delta = R[t] + GAMMA * last * (1 - D[t]) - V[t]
            running = delta + GAMMA * 0.95 * (1 - D[t]) * running
            advantage[t], last = running, V[t]
        S, A, L, V, adv = map(torch.cat, (S, A, L, V, advantage))
        returns, adv = adv + V, (adv - adv.mean()) / (adv.std() + 1e-8)
        for _ in range(epochs):
            for idx in torch.randperm(len(S)).split(2048):
                probs, value = net(S[idx])
                dist = torch.distributions.Categorical(probs)
                ratio = (dist.log_prob(A[idx]) - L[idx]).exp()
                policy = -torch.min(ratio * adv[idx], ratio.clamp(0.8, 1.2) * adv[idx]).mean()
                loss = policy + 0.5 * F.mse_loss(value.squeeze(1), returns[idx]) - 0.01 * (1 - r / rounds) * dist.entropy().mean()
                opt.zero_grad(); loss.backward()
                torch.nn.utils.clip_grad_norm_(net.parameters(), 0.5); opt.step()
        schedule.step()
        if (r + 1) % (rounds // 10) == 0:
            rate = success_rate(greedy(net))
            print(f"PPO  {r + 1}/{rounds} | catches from {rate:.1%} of positions")
            if rate > best:
                best, best_state = rate, {k: v.clone() for k, v in net.state_dict().items()}
    net.load_state_dict(best_state)
    return net, best


def train_q(episodes=60000):
    rng = random.Random(SEED)
    brain, env = GhostQLearning(alpha=0.5, gamma=GAMMA), HorrorEnvironment()
    free = [tuple(map(int, f)) for f in FREE]
    for episode in range(episodes):
        noise = rng.choice(free)
        env.ghost_pos, env.player_pos = list(rng.choice(free)), list(noise)
        env.last_noise = {'x': noise[0], 'y': noise[1], 'intensity': 0.5}
        state, done, steps = env._get_ai_state(), env.ghost_pos == env.player_pos, 0
        while not done and steps < 40:
            action = rng.randint(0, 3) if rng.random() < 0.25 else int(brain.predict(state))
            next_state, reward, done = env.step_ghost(action)
            brain.update(state, action, reward, next_state, done)
            state, steps = next_state, steps + 1
        if (episode + 1) % (episodes // 6) == 0:
            print(f"Q    {episode + 1}/{episodes} | catches from "
                  f"{success_rate(lambda s: np.array([brain.predict(x) for x in s])):.1%} of positions")
    return brain


if __name__ == "__main__":
    torch.manual_seed(SEED)
    dqn, _ = train_dqn()
    torch.save(dqn.state_dict(), "ghost_dqn_brain.pth")
    ppo, _ = train_ppo()
    torch.save(ppo.state_dict(), "ghost_ppo_brain.pth")
    train_q().save("ghost_q_table.npy")
    print("Training complete. Brains saved for play.py.")

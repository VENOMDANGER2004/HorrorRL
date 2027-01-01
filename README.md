# Horror RL

A first-person horror game where the monster is blind and hunts you by sound. A reinforcement learning brain decides every tile it walks to. Stay quiet and last from 12 AM to 6 AM.

**Play it in your browser: [horror-rl.vercel.app](https://horror-rl.vercel.app)**

It runs on computers and phones with nothing to install. Headphones are recommended.

> **Content warning:** blood, flashing images and sudden loud sounds. Blood, flashes and camera shake can be turned down in Settings.

[![Main menu of Horror RL](docs/menu.jpg)](https://horror-rl.vercel.app)

| | |
|---|---|
| ![The monster has heard the player](docs/chase.jpg) | ![Map of the field](docs/map.jpg) |
| ![Driving into the sunrise at 6 AM](docs/sunrise.jpg) | ![A found-footage tape in the forest](docs/tape.jpg) |

## Two versions

| | Browser version | Desktop version |
|---|---|---|
| Folder | `web/` | repository root |
| Built with | JavaScript, Three.js, Web Audio | Python, Ursina, PyTorch |
| Goal | Survive until 6 AM | Avoid the ghost for as long as you can |
| Extras | Menu, map, climbable ruins, voices, cutscenes, touch controls | Original prototype and the training code |

Both share the same 10 × 10 map, the same loudness levels and the same four kinds of brain.

## How the ghost thinks

The brain is never given your position. It only knows where the last sound came from, so the hunt is a partially observable problem.

**What it sees:** five numbers, `[ghost x, ghost y, noise x, noise y, noise loudness]`

**What it can do:** move up, down, left or right

**How loud you are:**

| Movement | Loudness |
|---|---|
| Sprint | 1.0 |
| Walk | 0.5 |
| Sneak or stand still | 0 |

A sound fades over time, so breaking away and going quiet really does work. In the browser version the ghost also patrols, searches the area where it lost you, and can sense you when you are very close.

### The four brains

| Brain | Method | How it behaves |
|---|---|---|
| MDP | Value iteration over the whole map | Takes the shortest path to every sound |
| Q-Learning | Lookup table learned by trial and error | Learned the map by walking it, with the odd random step |
| DQN | Neural network (two hidden layers of 128) with Double DQN and experience replay | Good instincts from a small network |
| PPO | Actor-critic network that samples its moves | Harder to predict at a corner |

### Results

Each brain was started from every possible pair of ghost and sound positions (8,372 in total). The score is how often it reached the sound within 40 steps.

| Brain | Desktop version | Browser version |
|---|---|---|
| MDP | 100% | 100% |
| Q-Learning | 99.98% | 99.99% |
| DQN | 99.95% | 99.49% |
| PPO | 99.81% | 99.99% |

The browser version uses smaller copies of the DQN and PPO networks (36 units per layer, 8-bit weights), trained to imitate the full ones. Its Q-table is learned from scratch on your device while the game loads, so that score varies slightly between runs.

## Controls

| Action | Browser | Phone | Desktop version |
|---|---|---|---|
| Move | W A S D | Left thumb | W A S D |
| Look | Mouse | Right thumb | Mouse |
| Run | Shift | Push the stick all the way | Left Shift |
| Sneak | C | Sneak button | Left Ctrl |
| Jump, or climb through a window | Space | Jump button | Space (jump only) |
| Map | M | Map button | Always on screen |
| Torch | F | Torch button | None |
| Pause | Esc | Pause button | None |
| Skip a cutscene | Enter | Tap the screen | None |
| Restart after being caught | R | Try again button | R |

## Run it yourself

```bash
git clone https://github.com/VENOMDANGER2004/HorrorRL.git
cd HorrorRL
```

### Browser version

There is no build step. Serve the `web` folder with any static server:

```bash
cd web
python -m http.server 8000
```

Then open <http://localhost:8000>. You need an internet connection, because Three.js, the fonts and the human model load from public CDNs.

To host your own copy on Vercel, import the repository and set **Root Directory** to `web`.

### Desktop version

```bash
pip install ursina torch numpy
python play.py
```

Tested with Python 3.13, Ursina 9.0 and PyTorch 2.16.

Choose the brain and the difficulty at the top of `play.py`:

```python
ACTIVE_MODEL = "MDP"    # MDP, Q_LEARNING, DQN or PPO
DIFFICULTY = "NORMAL"   # EASY, NORMAL, HARD or NIGHTMARE
```

### Train the brains again

```bash
python train.py
```

This trains DQN, PPO and Q-Learning on the CPU, prints how often each one catches its target, and overwrites the three brain files that `play.py` loads. MDP needs no training.

## Project structure

```
HorrorRL/
├── play.py                 Desktop game
├── environment.py          Map, noise rules and rewards
├── model.py                The four brains
├── train.py                Trains DQN, PPO and Q-Learning
├── ghost_dqn_brain.pth     Trained DQN
├── ghost_ppo_brain.pth     Trained PPO
├── ghost_q_table.npy       Trained Q-table
├── RLHorrorgame.ipynb      Early experiments and comparison charts
├── fix_model.py            Converts the 3D model to OBJ (needs trimesh)
├── asset_tester.py         Checks that the 3D model and sound load
├── docs/                   Screenshots for this page
└── web/                    Browser game
    ├── index.html
    ├── style.css, game.css
    ├── audio/              Voices, music and forest ambience
    └── js/
        ├── game.js         Game loop, controls and menus
        ├── brain.js        The four brains in JavaScript
        ├── weights.js      Compressed DQN and PPO networks
        ├── hunter.js       Hearing, chasing and searching
        ├── beast.js        The monster's body and movement
        ├── world.js        Map, sky, trees and ruins
        ├── audio.js        Sound effects made in code, and the mixer
        ├── kill.js         Death scene
        ├── dawn.js         6 AM ending
        └── ...
```

## Credits

- Made by **Vaibhav Sharma**
- [Three.js](https://threejs.org), [Ursina](https://www.ursinaengine.org) and [PyTorch](https://pytorch.org)
- The human body in the browser version comes from [MakeHuman](http://www.makehumancommunity.org) (CC0)
- The spoken lines are computer-generated with [Kokoro](https://github.com/hexgrad/kokoro)
- The music and ambience are original to this game, played with the FluidR3 GM instruments by Frank Wen (MIT license)
- The desktop version uses a model of Siren Head, a character created by Trevor Henderson. The browser version uses an original monster.

## License

The code is released under the [Boost Software License 1.0](LICENSE). The license does not cover the Siren Head character, model or textures.

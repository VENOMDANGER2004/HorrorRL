// Draws the scene to a small buffer, adds glow, then plays it back like a worn camcorder tape.
import * as T from 'three';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2));
quad.frustumCulled = false;
const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const vert = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fragmentShader, uniforms) => new T.ShaderMaterial({ vertexShader: vert, fragmentShader, uniforms, depthTest: false, depthWrite: false });

export class Tape {
  constructor(renderer) {
    this.r = renderer;
    const rt = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType });
    this.scene = rt(); this.a = rt(); this.b = rt();
    this.scene.depthBuffer = true; this.scene.depthTexture = new T.DepthTexture(4, 4);
    this.pick = pass(`uniform sampler2D t;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=l>=0.&&l<1e4?vec4(min(c,vec3(8.))*smoothstep(.55,1.6,l),1.):vec4(0.);}`, { t: { value: null } });
    this.blur = pass(`uniform sampler2D t;uniform vec2 d;varying vec2 v;void main(){vec3 c=texture2D(t,v).rgb*.227;
      c+=(texture2D(t,v+d*1.38).rgb+texture2D(t,v-d*1.38).rgb)*.316;c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.07;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, d: { value: new T.Vector2() } });
    this.u = { t: { value: null }, g: { value: null }, time: { value: 0 }, noise: { value: 0 }, fade: { value: 0 }, blood: { value: 0 }, res: { value: new T.Vector2() }, calm: { value: 0 }, gore: { value: 0 }, wet: { value: 0 }, move: { value: new T.Vector3() }, cam: { value: 0 }, cine: { value: 0 }, soft: { value: 0 }, lens: { value: new T.Vector4(0, 5, 0.1, 400) }, rays: { value: new T.Vector3() }, frame: { value: new T.Vector3(1, 1, 0) }, depth: { value: null }, hits: { value: Array.from({ length: 6 }, () => new T.Vector4()) } };
    this.out = pass(`uniform sampler2D t,g;uniform float time,noise,fade,blood,calm,gore,wet;uniform sampler2D depth;uniform float cam,soft,cine;uniform vec4 lens;uniform vec3 rays,frame;uniform vec4 hits[6];uniform vec3 move;uniform vec2 res;varying vec2 v;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      // blood on the lens: spatter thrown outward from the hit, then runs that crawl down the glass
      float spot(vec2 q,float amt){vec2 i=floor(q),f=fract(q);float m=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 o=vec2(x,y),c=i+o;float k=h(c+3.1);if(k>amt)continue;
        vec2 d=o+.25+.5*vec2(h(c),h(c+7.7))-f;float r=.12+.34*k/amt;m+=r*r/(dot(d,d)+.012);}return m;}
      float splash(vec2 p){vec2 a=vec2(res.x/res.y,1.),c=(p-vec2(.52,.46))*a;float r=length(c);vec2 q=c/max(r,.001)*pow(r,.55)*1.25;
        q+=.05*vec2(sin(p.y*23.),sin(p.x*19.));float e=gore*smoothstep(.05,.75,r+gore*.28);
        float m=spot(q*2.7+1.7,e*.6)+spot(q*6.5+9.,e*.34)*.9+spot(q*17.,e*.16)*.75;
        for(float s=0.;s<2.;s++){float n=16.+s*15.,X=p.x*n*a.x+sin(p.y*9.+s)*.16,c2=floor(X),k=h(vec2(c2,s+5.));if(k<gore*.55){
          float top=.35+.75*h(vec2(c2,s+8.)),len=min(1.1,wet*(.03+.16*h(vec2(c2,s+2.)))),y=top-p.y,w=abs(fract(X)-.5);
          if(y>0.&&y<len+.03){float wd=mix(.13,.3,smoothstep(len-.07,len,y))*(1.-smoothstep(len,len+.03,y));m=max(m,1.35*smoothstep(wd,wd*.35,w));}}}
        return m;}
      // a smash: blood thrown flat against the glass, with a ragged core, long rays, thrown drops and runs
      float smash(vec2 p){float m=0.,ar=res.x/res.y;for(int i=0;i<6;i++){vec4 k=hits[i];if(k.z<=0.)continue;
        vec2 c=vec2((p.x-k.x)*ar,p.y-k.y);float r=max(length(c),.001),an=atan(c.y,c.x),g=1.-exp(-k.w*24.),sd=floor(k.x*371.+k.y*913.);
        float R=.36+.1*sin(an*3.+sd)+.07*sin(an*7.-sd*2.)+.05*sin(an*13.+sd*3.); // lumpy middle, then a few rays of random length and width
        for(float j=0.;j<3.;j++){float u=an*.15915*(7.+j*4.)+h(vec2(sd,j))*9.,n=mod(floor(u),7.+j*4.),e=pow(h(vec2(n,sd+j)),3.);R+=e*(1.1-.2*j)*pow(max(0.,1.-abs(fract(u)-.5-.3*(h(vec2(sd,n))-.5))*(3.+5.*h(vec2(n+j,sd)))),2.2);}
        R*=k.z*g;float q=R/r;m=max(m,min(q*q,2.6));
        vec2 w=vec2(an*2.2282,log(r/k.z)*4.+sd),n=floor(w),f=fract(w)-.5;n.x=mod(n.x,14.);float s=h(n+sd);if(s<.42&&r>R&&r<k.z*g*2.1)m=max(m,1.5*smoothstep(.1+s*.8,.02+s*.3,length(f)));
        for(float j=0.;j<4.;j++){float x=(h(vec2(sd,j))-.5)*k.z*.95,len=min(k.z*3.,max(0.,k.w-.12)*(.03+.15*h(vec2(j,sd)))),y=-c.y,w2=.005+.01*h(vec2(j+9.,sd));
          if(y>0.&&y<len){float t=w2*(1.+smoothstep(len-.03,len,y));m=max(m,1.5*smoothstep(t,t*.35,abs(c.x-x-.004*sin(p.y*60.+j))));}}}
        return m;}
      float far(vec2 p){float z=texture2D(depth,p).r*2.-1.;return 2.*lens.z*lens.w/(lens.w+lens.z-z*(lens.w-lens.z));} // metres from the camera
      float defocus(float d){return soft+min(.02,lens.x*abs(1./lens.y-1./d));}
      void main(){vec2 p=v;float tick=floor(time*24.);vec2 edge=abs(p-.5)*2.-frame.xy;
        if(max(edge.x,edge.y)>0.&&frame.z<.001){gl_FragColor=vec4(0.,0.,0.,1.);return;}float old=1.-cine;
        vec2 c=p-.5;p+=c*dot(c,c)*.05*old;
        float line=floor(p.y*res.y*.5);
        p.x+=(h(vec2(line,tick))-.5)*.0016*(1.+noise*9.)*old;
        float band=smoothstep(.07,0.,abs(fract(p.y+time*.11)-.5))*(1.-calm)*old;
        p.x+=band*(h(vec2(line,tick+3.))-.5)*(.004+.05*noise);
        p.x+=step(.985-noise*.09,h(vec2(floor(p.y*18.),tick)))*noise*(h(vec2(tick,floor(p.y*18.)))-.5)*.14*(1.-calm);
        p.x+=cam*(smoothstep(.045,0.,p.y)*(h(vec2(line,tick))-.3)*.16+.0012*sin(p.y*40.+time*9.)); // head-switching tear along the bottom
        float s=(.0011+.0045*noise+dot(c,c)*.004)*(1.-.75*cine);
        vec3 col=vec3(texture2D(t,p+vec2(s,0.)).r,texture2D(t,p).g,texture2D(t,p-vec2(s,0.)).b);
        if(soft+lens.x>0.){float d=far(p),r=max(defocus(d),.0005),w=1.,j=h(p*res)*6.28;r=max(r,lens.x>0.?.006*step(.0061,defocus(far(p+vec2(.007,0.))))+r*0.:r);vec3 b=min(texture2D(t,p).rgb,vec3(9.)); // lens blur: each pixel spreads by its distance from the focus
          for(float i=0.;i<18.;i++){float a=i*2.4+j,q=r*sqrt((i+.7)/18.);vec2 o=p+vec2(cos(a)*res.y/res.x,sin(a))*q;float e=far(o),k=e>d?1.:smoothstep(q*.5,q,defocus(e));b+=min(texture2D(t,o).rgb,vec3(9.))*k;w+=k;}col=b/w;}
        if(dot(move,move)>1e-7){float j=h(p*res+tick*3.1);for(float i=0.;i<9.;i++){float k=(i+j)/9.;col+=texture2D(t,p+move.xy*(k-.5)-c*move.z*k).rgb;}col/=10.;} // streaks outward when running, sideways when turning
        vec3 glow=texture2D(g,p).rgb;col+=glow*.55+vec3(texture2D(g,p-vec2(.012,0.)).r,0.,0.)*.12;
        if(rays.z>.001){vec3 y=vec3(0.);float w=1.,j=h(p*res+tick);for(float i=0.;i<20.;i++){y+=texture2D(g,p+(rays.xy-p)*(i+j)/20.*.92).rgb*w;w*=.94;}col+=y*rays.z*.03*vec3(1.,.72,.44);} // light streaming past whatever stands in front of the sun
        if(cine>0.){vec3 y=vec3(0.);for(float i=1.;i<9.;i++)y+=(texture2D(g,p+vec2(i*.034,0.)).rgb+texture2D(g,p-vec2(i*.034,0.)).rgb)*exp(-i*.38);col+=y*vec3(.34,.24,.2)*.16*cine;}
        col=film(col*1.25);col=pow(col,vec3(1./2.2));
        float l=dot(col,vec3(.3,.59,.11));col=mix(vec3(l),col,.94);if(cine>0.){vec3 k=mix(vec3(l),col,1.08);k=mix(k*vec3(.88,1.,1.1),k*vec3(1.07,1.,.9),smoothstep(.06,.62,l));k=mix(k,k*k*(3.-2.*k),.42)+vec3(.008,.011,.016);col=mix(col,k,cine);} // cool shadows, warm light
        if(cam>0.){vec3 k=vec3(0.);for(float i=0.;i<5.;i++)k+=texture2D(t,p+vec2(.0035*i-.001,0.)).rgb;k=pow(film(k*.25),vec3(1./2.2));k-=dot(k,vec3(.3,.59,.11));float y=texture2D(t,p-vec2(.0022,0.)).g;y=pow(film(vec3(y*1.25)).g,1./2.2); // colour smears sideways, edges ring
          col=mix(col,clamp(l+(l-y)*.35,0.,1.)*vec3(.93,.97,.9)*.9+.05+k*1.15,cam);}
        col=mix(col,vec3(l*.95,l*.1,l*.05),blood);
        float sm=hits[0].z+hits[1].z+hits[2].z+hits[3].z+hits[4].z+hits[5].z;
        if(gore>.001||sm>0.){float m=max(gore>.001?splash(p):0.,smash(p)),on=smoothstep(.85,1.1,m);vec2 g2=vec2(dFdx(m),dFdy(m))*res.y*.012;
          vec3 wetc=vec3(.5,.014,.01)*(.62+.95*l)*(1.-.45*smoothstep(1.,2.6,m));wetc+=vec3(.85,.42,.34)*pow(clamp(dot(normalize(vec3(-g2,1.)),normalize(vec3(-.35,.75,.55))),0.,1.),20.)*.5;
          col=mix(col,wetc,on*.95);col=mix(col,col*vec3(1.,.45,.4),gore*.35);}
        float n=h(p*res+tick*vec2(7.1,3.3));
        col+=(n-.5)*(.075*(1.-.45*cine)+.3*noise*(1.-calm*.7));
        col=mix(col,vec3(n*.5),clamp(noise-.55,0.,1.)*(1.-calm*.8));
        col*=1.-(.05-.05*sin(p.y*res.y*3.14159))*old;
        col*=1.-dot(c,c)*1.15;
        col+=vec3(.022,.008,.006);
        if(frame.z>.001){vec2 q=max(abs(v-.5)*2.*(1.+.035*dot(c,c)*4.)-frame.xy+frame.z*vec2(res.y/res.x,1.),0.)*vec2(res.x/res.y,1.);col*=smoothstep(frame.z,frame.z-.012,length(q));} // an old tube television
        gl_FragColor=vec4(col*(1.-fade),1.);}`, this.u);
  }
  size(w, h, short) { // short = internal size of the short side: tape footage is soft, and this keeps phones fast
    const k = Math.min(1.5 * devicePixelRatio, short / Math.min(w, h)), W = Math.max(2, w * k | 0), H = Math.max(2, h * k | 0);
    this.r.setPixelRatio(1); this.r.setSize(W, H, false);
    this.scene.setSize(W, H); this.a.setSize(W >> 2, H >> 2); this.b.setSize(W >> 2, H >> 2);
    this.u.res.value.set(W, H);
  }
  smash(x, y, r) { const h = this.u.hits.value; this.hit = ((this.hit ?? -1) + 1) % 6; h[this.hit].set(x, y, r, 0); } // blood hits the glass at x, y (0 to 1)
  look(cine, cam, focus = 0, at = 5) { const u = this.u; u.cine.value = cine; u.cam.value = cam; u.lens.value.x = focus; u.lens.value.y = at; } // which film stock, how shallow the focus, and where it sits
  crop(aspect, round = 0) { const a = this.u.res.value.x / this.u.res.value.y; this.u.frame.value.set(aspect ? Math.min(1, aspect / a) : 1, aspect ? Math.min(1, a / aspect) : 1, round); } // black bars
  tick(dt) { for (const h of this.u.hits.value) if (h.z) h.w += dt; }
  wipe() { for (const h of this.u.hits.value) h.set(0, 0, 0, 0); }
  draw(material, target) { quad.material = material; this.r.setRenderTarget(target); this.r.render(quad, flat); }
  render(scene, camera, time) {
    const { pick, blur, u } = this;
    this.r.setRenderTarget(this.scene); this.r.render(scene, camera);
    pick.uniforms.t.value = this.scene.texture; this.draw(pick, this.a);
    for (const k of [1, 2.4]) {
      blur.uniforms.t.value = this.a.texture; blur.uniforms.d.value.set(k / this.a.width, 0); this.draw(blur, this.b);
      blur.uniforms.t.value = this.b.texture; blur.uniforms.d.value.set(0, k / this.a.height); this.draw(blur, this.a);
    }
    u.t.value = this.scene.texture; u.depth.value = this.scene.depthTexture; u.lens.value.z = camera.near; u.lens.value.w = camera.far; u.g.value = this.a.texture; u.time.value = time % 1000;
    this.draw(this.out, null);
  }
}

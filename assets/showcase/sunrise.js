// Earth imagery: NASA/GSFC Scientific Visualization Studio, Blue Marble and CPC clouds
// https://svs.gsfc.nasa.gov/3615/ • Black Marble 2016, NASA Earth Observatory
// https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/
class Sunrise {
  static vertex = `#version 300 es
    void main() {
      // Cover the viewport with one triangle.
      vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
      gl_Position = vec4(p, 0., 1.);
    }`;

  static fragment = `#version 300 es
    precision highp float;
    uniform sampler2D surface, lights, noiseMap;
    uniform vec2 resolution;
    uniform vec4 globe;   // projected centre, radius, eye distance in Earth radii
    uniform vec4 view;    // latitude, longitude, time, scroll
    uniform vec4 solar;   // sun direction on disk, emergence, peak
    uniform vec2 drift;
    out vec4 color;

    float random(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float stars(vec2 p, float scale) {
      vec2 c = p*scale;
      vec2 cell = floor(c);
      float n = random(cell);
      vec2 pos = vec2(fract(n*34.),fract(n*123.))*.72+.14;
      vec2 offset = (fract(c)-pos)/scale;
      float d = length(offset);
      float r = (.00024 + .00074*n*n) + .33/resolution.y;
      float intensity = smoothstep(.78,1.,n) * (.74+.26*sin(n*320. + view.z*(n+.32)));
      return intensity*(1.-smoothstep(.12*r,r,d) + .17*exp(-d*550.));
    }

    vec3 sky(vec2 p) {
      vec2 q = p + drift*.011;
      q.y += .31*q.x + sin(q.x*4.3)*.115;
      float band = exp(-abs(q.y-.29)*6.);
      float dust = 0.;
      vec2 uv = q*vec2(.014,.041);
      float weight = .51;
      for (int i = 0; i < 6; ++i) {
        dust += weight * texture(noiseMap,uv).r;
        uv = mat2(1.82,-1.15,1.15,1.82)*uv;
        weight *= .54;
      }
      float filament = band*pow(max(0.,dust-.26),2.)*.85;
      vec3 bg = vec3(.001,.005,.016) + vec3(.013,.029,.067)*dust*dust;
      bg += mix(vec3(.17,.52,1.1),vec3(.53,.32,.98),smoothstep(.45,.76,dust))*filament;
      vec2 s = p*(1.-.07*solar.z) + vec2(.0006*view.z,0.);
      float far = stars(s + drift*.007,97.);
      float near = stars(s + drift*.024,41.);
      return bg + vec3(.75,.84,1.)*(far*.54+near);
    }

    vec3 earth(vec2 disk, float limb, float alignment) {
      // Perspective ray/sphere intersection. The visible hemisphere changes with distance.
      float d = globe.w;
      float z = sqrt(max(0.,1.-dot(disk,disk)));
      vec3 n = vec3(disk*sqrt(d*d-1.), d*z+1.)/(d+z);
      float c = cos(view.x), s = sin(view.x);
      n.yz = mat2(c,-s,s,c)*n.yz;
      vec2 uv = vec2(.5 + (atan(n.x,n.z)+view.y)*.15915494, .5-asin(clamp(n.y,-1.,1.))*.31830989);
      vec3 map = texture(surface,uv).rgb;
      float lamps = texture(lights,uv).r;
      float clouds = smoothstep(.26,.95,min(map.r,map.b));
      float textureGrain = texture(noiseMap,uv*118.).r;
      float detail = texture(noiseMap,uv*38.).r-.5;
      float cloudEdge = max(0.,clouds-smoothstep(.26,.95,texture(surface,uv+vec2(0.,.001)).r));
      clouds = max(0.,clouds*(.89+textureGrain*.22)+detail*.18+cloudEdge*.73);
      float gleam = textureLod(lights,uv,3.).r;
      float sunrise = solar.z;
      float twilight = exp(-limb*11.) * (.18+.82*alignment)*sunrise;
      vec3 base = vec3(.001,.004,.014) + vec3(.007,.022,.068)*map.g;
      base += vec3(.18,.26,.42)*clouds*(.21+1.22*twilight);
      base += vec3(.07,.32,.93)*twilight*(map.b*.55+clouds*.79);
      vec3 city = vec3(1.,.48,.17)*(.08*sqrt(lamps)+2.05*lamps+.29*gleam)*(.65+textureGrain*.7);
      city += vec3(.82,.74,.56)*lamps*lamps;
      base += city*(1.-.62*clouds)*(1.-twilight)*(.92+.25*(1.-sunrise));
      return base;
    }

    vec3 flare(vec2 p, vec2 sun, float energy) {
      vec2 delta = p-sun;
      float d = max(length(delta),.0003);
      float beam = exp(-abs(delta.y)*360.-abs(delta.x)*4.);
      float halo = .013/(d+.013) + .39*exp(-13.*d);
      float rays = .54+.46*cos(atan(delta.y,delta.x)*12.);
      vec3 glow = vec3(1.,.68,.22)*(.014/d + .98*pow(rays,9.)*exp(-36.*d));
      glow += vec3(.48,.60,1.)*halo;
      glow += vec3(.37,.55,1.)*beam*.9;
      glow += vec3(1.,.84,.65)*1.6*exp(-d*d*3600.);
      // Faint reflections along the optical axis.
      float ring = length(p+sun*.69);
      glow *= exp(-5.6*d);
      glow += vec3(.22,.26,.48)*(.19*exp(-90.*abs(ring-.059))+.1*exp(-ring*14.));
      return glow*energy;
    }

    void main() {
      vec2 p = (gl_FragCoord.xy-.5*resolution)/resolution.y;
      vec2 disk = (p-globe.xy)/globe.z;
      float radius = length(disk);
      float edge = (radius-1.)*globe.z;
      float dist = abs(edge);
      float aligned = pow(max(0.,dot(disk/max(radius,.001),solar.xy)),9.);
      float nearSun = exp(-length(disk-solar.xy)*3.);
      vec3 rgb;
      if (radius < 1.) {
        rgb = earth(disk,dist,aligned);
      } else {
        rgb = sky(p);
      }

      // The cold atmospheric fringe turns white and gold near the emerging sun.
      float scatter = .14+.61*aligned+.25*solar.z;
      float height = min(1.,globe.z*1.9+.29);
      float path = dist/height;
      rgb += scatter*vec3(.01,.16,.69)*exp(-path*(radius<1. ? 17. : 33.));
      rgb += scatter*vec3(.036,.44,2.55)*exp(-path*139.);
      rgb += scatter*vec3(.95,1.73,2.)*exp(-path*620.);
      rgb += pow(nearSun,3.)*solar.z*vec3(1.8,.53,.08)*exp(-path*96.);

      vec2 sun = globe.xy+solar.xy*(globe.z+mix(-.025,.006,solar.z));
      float energy = (.83*solar.z + solar.w*1.25)*(1.-.87*view.w);
      rgb += flare(p,sun,energy);
      rgb += vec3(1.,.39,.10)*solar.z*exp(-abs(p.x-sun.x)*19.-abs(p.y-sun.y)*24.)*(1.-view.w);
      rgb *= 1.-.48*smoothstep(.29,.53,-p.y)*(1.-view.w);
      rgb = mix(rgb, vec3(.008,.014,.036), view.w*.40);
      // Smooth highlight rolloff and a single level of dither for the deep sky.
      rgb = 1.-exp(-rgb*1.18);
      color = vec4(rgb+(random(gl_FragCoord.xy)-.5)/255.,1.);
    }`;

  static async load(canvas) {
    const images = await Promise.all(['earth-map','city-map'].map(async id => {
      const src = document.getElementById(id).href;
      if (src.startsWith('file:')) throw new Error('WebGL textures require HTTP or inline images');
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    }));
    return new Sunrise(canvas, images);
  }

  constructor(canvas, images) {
    const gl = canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false});
    if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) throw new Error('WebGL unavailable');
    this.gl = gl;
    const program = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,Sunrise.vertex],[gl.FRAGMENT_SHADER,Sunrise.fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.uniform = {};
    for (const name of ['resolution','globe','view','solar','drift']) {
      this.uniform[name] = gl.getUniformLocation(program,name);
    }
    const noise = new Uint8Array(256*256);
    for (let i=0; i<noise.length; ++i) noise[i] = Math.random()*256;
    ['surface','lights','noiseMap'].forEach((name,i) => {
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
      if (i===2) gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
      else gl.texImage2D(gl.TEXTURE_2D,0,i===0 ? gl.RGB : gl.R8,i===0 ? gl.RGB : gl.RED,gl.UNSIGNED_BYTE,images[i]);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(gl.getUniformLocation(program,name),i);
    });
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Texture upload failed');
    this.resize();
  }

  resize() {
    const gl = this.gl;
    const canvas = gl.canvas;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    const scale = Math.min(2,devicePixelRatio,Math.sqrt(2150000/(width*height)));
    canvas.width = width*scale;
    canvas.height = height*scale;
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(this.uniform.resolution,canvas.width,canvas.height);
    this.aspect = width/height;
  }

  draw(time, scroll, target, mouseX, mouseY) {
    const gl = this.gl, u = this.uniform;
    const curve = a => {
      const x = Math.max(0,Math.min(1,a));
      return x*x*(3-2*x);
    };
    const mix = (a,b,t) => a+(b-a)*t;
    const approach = curve(time/3.5);
    const rise = curve((time-.52)/1.42);
    const flash = Math.exp(-(((time-1.88)/.42)**2));
    const away = curve(scroll);
    const start = Math.min(.312,this.aspect*.415);
    const end = Math.min(3.1,Math.max(.81,this.aspect*1.08));
    const radius = start*(end/start)**approach;
    const apparent = radius*(target.radius/radius)**away;
    const apex = mix(.305,.5-(this.aspect < 1 ? .615 : .58),curve(time/2.82));
    const cx = mix(mouseX*.019, target.x,away);
    const cy = mix(apex+mouseY*.012, target.y+target.radius,away)-apparent+.135*Math.sin(Math.PI*away);
    const eye = mix(mix(4.3,2.32,approach),4.,away);
    const lat = mix(mix(.55,this.aspect < 1 ? .125 : -.047,approach),.51,away)+mouseY*.022;
    const lon = 2.17+.206*approach+Math.sin(time*.048)*.13+mouseX*.06-away*.22;
    const angle = .62-.55*approach-.83*away+mouseX*.044;
    gl.uniform4f(u.globe,cx,cy,apparent,eye);
    gl.uniform4f(u.view,lat,lon,time,away);
    gl.uniform4f(u.solar,Math.sin(angle),Math.cos(angle),rise,flash);
    gl.uniform2f(u.drift,mouseX+away,mouseY-away);
    gl.drawArrays(gl.TRIANGLES,0,3);
  }
}

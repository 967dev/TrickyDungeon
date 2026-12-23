// Обе стороны пакета сходятся на запаянных краях. У отрывной полосы
// и основной части одна линия разрыва. Все расстояния в полуширинах пачки.
function createPackScene(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,src){
    const s=gl.createShader(type);
    gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
    gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`
  layout(location=0) in vec3 grid;
  uniform vec2 projection,lean;
  uniform float t,clockTime,part,card;
  out vec3 pos;
  out vec2 uv;
  out vec2 above;
  mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  vec2 offset(float i,float fan){
    return vec2(.61*i,-.09*i*i)*fan;
  }
  void main(){
    float u=grid.x, v=grid.y, side=grid.z;
    float x=u*2.-1.;
    float rip=smoothstep(.15,.83,t);
    float fly=smoothstep(.79,1.52,t);
    float drop=smoothstep(1.,2.,t);
    float move=smoothstep(0.,.37,t);
    vec3 p;
    above=vec2(4.);
    if(part<2.){
      float cut=.144+.0013*sin(231.*u)+.001*sin(112.*u);
      bool top=part>0.;
      v=top?v*cut:mix(cut,1.,v);
      uv=vec2(u,v);
      float y=(.5-v)*3.16;
      float endDist=min(v,1.-v);
      float seam=1.-smoothstep(.043,.061,endDist);
      y+=sign(y)*.027*(1.-smoothstep(0.,.05,endDist))*(abs(fract(u*16.)*2.-1.)-.5);
      float edge=1.-abs(x);
      float seal=smoothstep(0.,.14,edge);
      float fill=smoothstep(.025,.15,endDist);
      float crease=sin(17.*y+15.*edge+sin(7.*y))+.26*sin(35.*y-11.*edge);
      float foil=.117+.043*(1.-x*x)+.021*crease*exp(-edge*6.);
      float z=foil*seal*fill+.003*seam*sin(v*785.)*seal;
      z+=.015*seal*sin(edge*30.-endDist*40.)*exp(-7.*abs(edge-2.*endDist)-5.*endDist);
      x*=1.-.023*fill+.005*sin(4.*y+2.);
      float split=smoothstep(-.095,.1,rip*1.22-u-.11);
      z+=.075*split*(1.-x*x)*exp(-abs(v-cut)*13.);
      p=vec3(x,y,z*side);
      if(top){
        // Полоса сначала заворачивается вокруг ещё запечатанной части.
        float loose=max(0.,rip-u);
        p.y+=loose*.64+split*.045;
        p.z+=.28*sin(4.2*loose)*split;
        p.yz-=vec2(1.38,0.);
        p.yz=rot(-loose*1.1+fly*7.)*p.yz;
        p.xy=rot(fly*1.8)*p.xy;
        p.yz+=vec2(1.38,0.);
        p+=vec3(-3.3,1.9,1.1)*fly;
      }else{
        // Пока стопка внутри, обёртка скользит строго вдоль карт.
        float freeFall=smoothstep(1.51,2.,t);
        p.xy=rot(freeFall*.32)*p.xy;
        p.y-=drop*4.9;
        p.z+=freeFall*.75;
      }
    }else{
      // Пять отдельных карт со скруглёнными углами и толщиной.
      uv=vec2(u,v);
      vec2 q=vec2(x*.815,(.5-v)*2.282);
      vec2 center=clamp(q,vec2(-.745,-1.071),vec2(.745,1.071));
      vec2 d=q-center;
      p=vec3(center+d*min(1.,.07/max(.001,length(d))),side*.009);
      float lift=smoothstep(1.,1.62,t);
      float fan=smoothstep(1.53,2.42,t);
      float arc=sin(fan*3.14159);
      // Каждая карта вращается в своей плоскости. Шаг между плоскостями
      // больше толщины карты (.018) даже в закрытой пачке.
      p.xy=rot(-card*.213*fan)*p.xy+offset(card,fan);
      p.z+=card*mix(.027,.082,fan);
      if(card<2.)above=rot((card+1.)*.213*fan)*(p.xy-offset(card+1.,fan));
      // Наклоняется веер целиком, вместе с центрами карт.
      p.xz=rot(.22*arc)*p.xz;
      p.yz=rot(-.09*arc)*p.yz;
      p+=vec3(0.,-.1+.62*lift-.38*fan,.54*fan);
    }
    float sway=(1.-move);
    p.xz=rot(sway*(lean.x+.19*sin(clockTime*.82))+.23*sin(4.1*t)*move*(1.-drop))*p.xz;
    p.yz=rot(sway*(lean.y-.07)+.13*sin(3.2*t)*move)*p.yz;
    p.xy=rot(sway*(-.064+.026*sin(clockTime*.9))-.095*sin(rip*3.14159))*p.xy;
    p.y+=.045*cos(clockTime*1.4)*sway-.11*sin(rip*3.14159);
    pos=p;
    gl_Position=vec4(p.xy*projection,-p.z,6.6-p.z);
  }`);
  shader(gl.FRAGMENT_SHADER,`
  uniform sampler2D ink;
  uniform float winter,t,part;
  in vec3 pos;
  in vec2 uv;
  in vec2 above;
  out vec4 color;
  float grain(vec2 p){
    vec3 h=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    h+=dot(h,h.yzx+33.33);
    return fract((h.x+h.y)*h.z)-.5;
  }
  void main(){
    vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
    vec3 eye=normalize(vec3(0.,0.,6.6)-pos);
    float edge=min(uv.x,1.-uv.x);
    float end=min(uv.y,1.-uv.y);
    float fleck=0.;
    if(part<2.){
      // Зерно закреплено на фольге, складки сильнее около швов.
      vec2 texel=uv*vec2(440.,690.);
      fleck=grain(floor(texel));
      float folds=exp(-edge*14.)+.62*exp(-end*17.);
      float wave=sin(uv.y*76.+sin(uv.x*38.))+sin(uv.x*61.+uv.y*44.);
      vec2 wrinkle=vec2(sin(uv.x*146.+wave*2.7),cos(uv.y*235.+wave));
      n=normalize(n+vec3(wrinkle*(.008+.06*folds)+vec2(.036,-.018)*fleck,0.));
    }
    vec3 refl=reflect(-eye,n);
    vec3 base=texture(ink,uv,-.65).rgb;
    float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.);
    float soft=dot(n,normalize(vec3(-.6,.6,1.)));
    float strip=refl.x+refl.y*.42;
    float a=exp(-19.*pow(abs(strip+.52),2.));
    float b=exp(-120.*pow(abs(strip-.64),2.));
    float metallic=smoothstep(.25,.85,max(max(base.r,base.b),base.g));
    vec3 light=mix(vec3(1.,.89,.71),vec3(.62,.85,1.),winter);
    vec3 paint=base*(.73+.31*soft+metallic*.27*a);
    paint+=light*(a*.22+b*.47+rim*.59)*(part>1.?.37:1.);
    if(part<2.){
      paint+=light*(.082+.09*a)*fleck;
      // Узкая отбортовка и отражение в рёбрах сварки.
      paint+=light*(.33*exp(-abs(edge-.019)*550.)+.16*exp(-abs(edge-.028)*650.));
      paint+=light*.085*cos((end-.012)*785.)*(1.-smoothstep(.043,.061,end));
      paint+=light*.34*exp(-edge*75.);
      paint+=light*exp(-abs(uv.y-.144)*29.)*smoothstep(.2,.95,t)*(1.-smoothstep(1.,1.64,t));
    }else{
      if(edge<.013||min(uv.y,1.-uv.y)<.01)paint=light*.84;
      // Мягкая тень соседней карты подчёркивает порядок слоёв.
      vec2 q=abs(above+vec2(.025,.037))-vec2(.745,1.071);
      float dist=length(max(q,0.)) + min(max(q.x,q.y),0.)-.07;
      paint*=.42+.58*smoothstep(-.05,.085,dist);
    }
    color=vec4(paint,1.);
  }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const loc=name=>gl.getUniformLocation(program,name);
  const uniforms=Object.fromEntries(['projection','lean','t','clockTime','part','winter','card'].map(k=>[k,loc(k)]));
  function mesh(nx,ny,card=false){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const points=[],indices=[],stride=nx+1,offset=stride*(ny+1);
    function face(a,b,c,d){indices.push(a,b,c,b,d,c)}
    for(const side of [1,-1]){
      for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
        const i=points.length/3;
        points.push(x/nx,y/ny,side);
        if(x&&y)face(i,i-1,i-stride,i-stride-1);
        if(card&&side<0){
          if(x&&(y===0||y===ny))face(i,i-1,i-offset,i-offset-1);
          if(y&&(x===0||x===nx))face(i,i-stride,i-offset,i-offset-stride);
        }
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.enableVertexAttribArray(0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    return ()=>{
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    };
  }
  const body=mesh(128,168),strip=mesh(128,32),card=mesh(32,32,true);
  function texture(src){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    return tex;
  }
  const foil=texture(packPrint(true)),standard=texture(packPrint(false));
  const back=texture(packPrint(false,true)),winterBack=texture(packPrint(true,true));
  return function render(winter,t,clock,x,y){
    // Сглаживание тонких линий даже на экране 1×. Ограничиваем площадь буфера.
    const area=canvas.clientWidth*canvas.clientHeight;
    const dpr=Math.max(1,Math.min(2,Math.sqrt(1500000/Math.max(1,area))));
    const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(!w||!h)return;
    if(canvas.width!==w||canvas.height!==h){
      canvas.width=w;canvas.height=h;
      gl.viewport(0,0,w,h);
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    // Отъезд камеры под ширину веера, в том числе в портретной ориентации.
    const zoom=Math.max(0,Math.min(1,(t-1.46)/.9));
    const idle=Math.min(3.41,4.6*w/h);
    const f=idle+(Math.min(idle,2.3*w/h)-idle)*zoom*zoom*(3-2*zoom);
    gl.uniform2f(uniforms.projection,f*h/w,f);
    gl.uniform2f(uniforms.lean,x,y);
    gl.uniform1f(uniforms.t,t);
    gl.uniform1f(uniforms.clockTime,clock);
    gl.uniform1f(uniforms.winter,winter?1:0);
    gl.bindTexture(gl.TEXTURE_2D,winter?foil:standard);
    gl.uniform1f(uniforms.part,0);body();
    if(t<1.46){gl.uniform1f(uniforms.part,1);strip()}
    if(t>.12){
      gl.bindTexture(gl.TEXTURE_2D,winter?winterBack:back);
      gl.uniform1f(uniforms.part,2);
      for(let i=-2;i<=2;i++){gl.uniform1f(uniforms.card,i);card()}
    }
  };
}

// Integrate a view ray through the outer atmosphere. The entry/exit
// points share the Earth and cloud radii from sky.js. We only march the
// narrow limb, where curvature makes a plane-parallel model break down.
export const limb=`
vec3 atmosphereEdge(vec3 color,vec3 d,vec3 earth,float mu,float h,float solarDist){
 float afternoon=day+dawn;
 float terminator=dawn*exp(-2.95*solarDist);
 float grazing=exp(-max(0.,-h)*10.);
 vec3 depth=vec3(0.),inscatter=vec3(0.);
 if(h<.049&&h>-.18){
  const float R=.9229165,Rt=.939;
  float chord=sqrt(max(0.,mu*mu+Rt*Rt-1.));
  float start=mu-chord;
  float end=h>0.?mu+chord:mu-sqrt(max(0.,mu*mu-.385*.385));
  float stepSize=max(0.,end-start)/8.;
  vec3 beta=vec3(.0041,.0101,.0225);
  vec3 lightColor=mix(vec3(.76,.92,1.),vec3(1.,.38,.086),dawn);
  for(int i=0;i<8;i++){
   vec3 p=d*(start+(float(i)+.5)*stepSize)-earth;
   float km=max(0.,length(p)-R)*6900.;
   // Exponential density of air, high thin aerosols, ozone absorption.
   float air=exp(-km*.112);
   float dust=exp(-km*.36);
   float ozone=max(0.,1.-abs(km-25.)/19.);
   vec3 density=air*beta+.014*dust+ozone*vec3(.00165,.00099,.00008);
   vec3 optical=density*stepSize*6900.;
   float zenith=dot(normalize(p),sunAxis);
   float light=smoothstep(-.104,.06,zenith+.002*km);
   vec3 toLight=exp(-beta*air*8.9/max(.045,.5*(zenith+sqrt(zenith*zenith+.004))));
   vec3 transmission=exp(-depth);
   vec3 scatter=1.-exp(-optical);
   inscatter+=transmission*scatter*(.24+.76*toLight)*(.23+.77*light);
   depth+=optical;
  }
  vec3 hue=vec3(.016,.125,.5);
  vec3 sunlight=inscatter*(vec3(.44,.86,1.47)+1.23*pow(1.-min(1.,solarDist),6.)*lightColor);
  sunlight=mix(sunlight,vec3(1.45,.35,.06)*inscatter.zyx+.21*sunlight,dawn);
  float strength=smoothstep(-.175,-.006,h)*(1.-smoothstep(.036,.049,h));
  vec3 film=mix(hue*inscatter*vec3(1.,1.,.69),sunlight,day+.87*terminator);
  color=mix(color,color*exp(-.51*depth)+film,strength);
 }
 // A thin layer of night airglow sits above the scattering atmosphere.
 float height=abs(h)*(h>0.?1.27:.69);
 vec3 glow=vec3(.034,.20,.47)*(1.-.67*day)+vec3(.04,.19,.32)*day;
 glow*=1.-.92*dawn;
 color+=glow*(exp(-height*131.)+.36*exp(-height*39.));
 color+=vec3(.071,.146,.141)*(1.-afternoon)*exp(-abs(h-.031)*347.)*(.62+.38*sin(d.x*11.+time*.034));
 color+=vec3(.72,.25,.039)*dawn*exp(-height*165.)*(.32+1.6*terminator);
 color+=vec3(.073,.072,.13)*dawn*exp(-abs(h-.011)*95.);
 color+=vec3(.73,.27,.08)*terminator*exp(-height*17.)*grazing;
 return color;
}
vec3 solarDisc(vec3 d,float distanceToSun,float h){
 float strength=(day+dawn)*smoothstep(-.002,.002,h);
 vec3 tint=mix(vec3(1.,.944,.843),vec3(1.,.56,.19),dawn);
 float r=distanceToSun;
 float core=1.-smoothstep(.00422,.00495,r);
 float halo=.0046/(r+.00084)+.074*exp(-5.9*r)+.58*exp(-54.*r);
 return strength*(tint*halo+vec3(5.5,5.16,4.48)*core);
}
`

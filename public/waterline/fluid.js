// A damped, coupled surface. Local impulses propagate to neighbours instead of moving in phase.
export class FluidSurface{
 constructor(count=41){this.height=new Float64Array(count);this.speed=new Float64Array(count);this.acceleration=new Float64Array(count);this.seed=917;this.accumulator=0;this.elapsed=0;this.nextImpulse=.6;}
 random(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296;}
 impulse(position,strength=4){const center=Math.round(Math.max(0,Math.min(1,position))*(this.height.length-1));for(let d=-2;d<=2;d++){const i=center+d;if(i>=0&&i<this.speed.length)this.speed[i]+=strength*Math.exp(-d*d*.65);}}
 update(dt,{frozen=false,energy=1}={}){if(frozen){this.height.fill(0);this.speed.fill(0);this.accumulator=0;return;}this.accumulator+=Math.min(dt,.05);this.elapsed+=dt;if(this.elapsed>this.nextImpulse){this.impulse(.08+this.random()*.84,(this.random()-.5)*12*energy);this.nextImpulse=this.elapsed+1.2+this.random()*1.8;}
 const step=1/120;while(this.accumulator>=step){for(let i=0;i<this.height.length;i++){const h=this.height[i],l=this.height[Math.max(0,i-1)],r=this.height[Math.min(this.height.length-1,i+1)];this.acceleration[i]=(l+r-2*h)*92-h*13-this.speed[i]*3.8;}for(let i=0;i<this.height.length;i++){this.speed[i]+=this.acceleration[i]*step;this.height[i]=Math.max(-5,Math.min(5,this.height[i]+this.speed[i]*step));}this.accumulator-=step;}}
 sample(position){const v=Math.max(0,Math.min(1,position))*(this.height.length-1),i=Math.floor(v),t=v-i;return this.height[i]*(1-t)+this.height[Math.min(i+1,this.height.length-1)]*t;}
}

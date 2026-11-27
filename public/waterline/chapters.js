export const chapters = [
 {id:'0',level:0,name:'EMPTY',zh:'空池',mechanisms:['DEFINE','VOID','POTENTIAL'],statement:'水尚未进入，<br>容量已经存在。',description:'空，是等待被占据的余量。',english:'AS WATER RISES,<br>CAPACITY DISAPPEARS.',space:'展线 01 · 入口 / 低位、留白',caseId:null},
 {id:'30',level:30,name:'ACCUMULATION',zh:'蓄积',mechanisms:['CATCH','GATHER','STORE'],statement:'流动进入，<br>并开始留下。',description:'零散的流动被截住、汇聚，逐渐形成存量。',english:'FLOW BECOMES STORAGE.',space:'展线 02 · 一层 / 档案逐渐进入',caseId:'B-01'},
 {id:'50',level:50,name:'BALANCE',zh:'平衡',mechanisms:['EXCHANGE','RECIRCULATE','REGULATE'],statement:'池的目的，<br>不只是装满。',description:'进入与释放共同维持水位。储存的容器，成为持续调节的系统。',english:'A SYSTEM IN EXCHANGE.',space:'展线 03 · 楼梯 / 交换与转折',caseId:'C-01'},
 {id:'80',level:80,name:'PRESSURE',zh:'承压',mechanisms:['RESERVE','BUFFER','DIVERT','OVERLOAD'],statement:'积蓄越多，<br>余地越少。',description:'当进入持续超过释放，下一次变化还能被容纳吗？',english:'WHAT REMAINS IS CAPACITY.',space:'展线 04 · 二层 / 密度增加，余量收紧',caseId:'D-11'},
 {id:'100',level:100,name:'THRESHOLD',zh:'临界',mechanisms:['MEASURE','THRESHOLD','TRIGGER'],statement:'刻度，<br>成为警戒。',description:'水面与容量边界重合。已经满，仍在边界之内。',english:'MEASUREMENT BECOMES WARNING.',space:'展线 05 · 临界水平面 / 停顿',caseId:null},
 {id:'101',level:101,name:'OVERFLOW',zh:'越界',mechanisms:['OVERFLOW','BREACH','SPREAD'],statement:'只越过一线，<br>内外关系改变。',description:'水离开容器。边界不再决定流动的方向。',english:'BEYOND THE CAPACITY OF THE CONTAINER.',space:'展线 06 · 边界外 / 扩散',caseId:'F-03'},
 {id:'after',level:0,name:'AFTER WATER',zh:'退水之后',mechanisms:['TRACE','RESIDUE','REUSE'],statement:'水已退去，<br>线仍留下。',description:'此刻的空白，已经有了历史。',english:'THE WATER HAS LEFT.<br>THE LINE REMAINS.',space:'展线 07 · 出口 / 水痕与沉积',caseId:null}
];
export const stops=[0,.16,.32,.49,.65,.81,.98];
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
// Chapter holds and transitions depend only on scroll position. Reversing is deterministic.
export function resolveState(p,time=0,reduced=false){
 p=clamp(p);let chapter=0,level=0;
 if(p<.10){chapter=0;level=0;}
 else if(p<.26){chapter=1;level=30*ease((p-.10)/.06);}
 else if(p<.42){chapter=2;level=30+20*ease((p-.26)/.06);if(p>=.32&&!reduced)level+=Math.sin(time*.72)*.65;}
 else if(p<.59){chapter=3;level=50+30*ease((p-.42)/.07);}
 else if(p<.65){chapter=3;level=80+20*ease((p-.59)/.06);}
 else if(p<.77){chapter=4;level=100;}
 else if(p<.88){chapter=5;level=101;}
 else{chapter=6;level=101*(1-clamp((p-.88)/.115));}
 const breach=chapter===5?ease((p-.77)/.035):chapter===6?1-ease((p-.88)/.004):0;
 const residue=chapter===6?ease((p-.88)/.04):0;
 return {progress:p,chapter,level,capacity:100-level,breach,residue,frozen:chapter===0||chapter===4||reduced||(chapter===6&&p>=.995)};
}

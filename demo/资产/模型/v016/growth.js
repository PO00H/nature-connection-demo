// Presentation only. Never alter the exchange ledger.
export class BankState {
 constructor(){this.reset()}
 reset(){this.time=0;this.life=0;this.wind=0}
 step(x,revision){
  if(this.revision!==revision||x.time<this.time){this.reset();this.revision=revision}
  const dt=x.time-this.time;
  this.time=x.time;
  const target=(x.vitality??(1-Math.exp(-12*x.E)));
  this.life+=(target-this.life)*(-Math.expm1(-dt/(target>this.life?1.12:29)));
  const breeze=x.active&&x.phase==='in'?Math.sin(Math.PI*x.progress)**.8:0;
  this.wind+=(breeze-this.wind)*(-Math.expm1(-dt/(breeze>this.wind?.32:.78)));
 }
}

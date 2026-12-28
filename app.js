'use strict';
const $=id=>document.getElementById(id);
const db=Array.isArray(window.QUESTIONS)?window.QUESTIONS:[];
const cats=[...new Set(db.map(q=>q.category))].sort((a,b)=>a.localeCompare(b,'it'));
const catSelect=$('category');
for(const c of cats){const opt=document.createElement('option');opt.value=c;opt.textContent=c+' ('+db.filter(q=>q.category===c).length+')';catSelect.appendChild(opt)}
let game=null,deadline=0,interval=null,locked=false;
function show(name){for(const id of ['setup','play','handoff','summary'])$(id).classList.toggle('hidden',id!==name)}
function shuffle(a){for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function pickQuestions(cat){
 const pool=db.filter(q=>q.category===cat&&q.options.length===5&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<5);
 if(pool.length<3)throw new Error('Non ci sono abbastanza domande per questa categoria.');
 let used=[];try{used=JSON.parse(localStorage.getItem('qc24_used_'+cat)||'[]')}catch{}
 if(!Array.isArray(used))used=[];
 const chosen=[];
 for(let n=0;n<3;n++){
  let available=pool.filter(q=>!used.includes(q.original_id)&&!chosen.includes(q));
  if(!available.length){used=[];available=pool.filter(q=>!chosen.includes(q))}
  // Weighted long-run target 25% easy, 50% medium, 25% hard.
  const weights={easy:.25,medium:.5,hard:.25};
  const counts={easy:0,medium:0,hard:0};
  for(const q of chosen)counts[q.difficulty]=(counts[q.difficulty]||0)+1;
  const r=Math.random(),target=r<.25?'easy':r<.75?'medium':'hard';
  const subset=available.filter(q=>q.difficulty===target);
  const candidates=subset.length?subset:available;
  const q=candidates[Math.floor(Math.random()*candidates.length)];chosen.push(q);used.push(q.original_id);
 }
 try{localStorage.setItem('qc24_used_'+cat,JSON.stringify(used))}catch{}
 return chosen.map(q=>({...q,order:shuffle([0,1,2,3,4])}));
}
// Defender wins any question unless only the attacker answers correctly.
function losses(a,b,d){
 if(a<b){const lostA=Math.min(a,d);return {attack:lostA,defense:a-lostA}}
 const slots=Math.min(a,b);const lostA=Math.min(slots,Math.max(0,d-(3-slots)));
 return {attack:lostA,defense:slots-lostA};
}
window.QC24_TEST={losses};
function start(){try{game={a:+$('attack').value,b:+$('defense').value,category:catSelect.value,qs:pickQuestions(catSelect.value),turn:0,idx:0,answers:[[],[]]};renderQuestion()}catch(e){alert(e.message)}}
function renderQuestion(){clearInterval(interval);locked=false;show('play');const q=game.qs[game.idx];$('role').textContent=game.turn===0?'ATTACCANTE':'DIFENSORE';$('questionCounter').textContent='Domanda '+(game.idx+1)+' di 3';$('questionText').textContent=q.q;$('bar').style.width=((game.idx+(game.turn*3))/6*100)+'%';$('next').classList.add('hidden');$('status').textContent='Seleziona una risposta prima che scada il tempo.';const area=$('answers');area.replaceChildren();q.order.forEach((real,j)=>{const b=document.createElement('button');b.className='choice';b.textContent=(j+1)+'. '+q.options[real];b.addEventListener('click',()=>answer(real));area.appendChild(b)});deadline=Date.now()+10000;tick();interval=setInterval(tick,100)}
function tick(){if(locked)return;const ms=Math.max(0,deadline-Date.now());$('timer').textContent=Math.ceil(ms/1000);$('timer').classList.toggle('low',ms<=3000);if(ms<=0)answer(null)}
function answer(value){if(locked)return;locked=true;clearInterval(interval);game.answers[game.turn][game.idx]=value;for(const b of $('answers').children){b.disabled=true;const number=Number(b.textContent.split('.')[0])-1;if(value!==null&&game.qs[game.idx].order[number]===value)b.classList.add('selected')}$('status').textContent=value===null?'Tempo scaduto: nessuna risposta registrata.':'Risposta registrata. La soluzione sarà visibile solo nel riepilogo.';$('next').textContent=game.idx===2?(game.turn===0?'Passa alla difesa':'Mostra il riepilogo'):'Prossima domanda';$('next').classList.remove('hidden');$('bar').style.width=((game.idx+1+game.turn*3)/6*100)+'%'}
function next(){if(!game)return;if(game.idx<2){game.idx++;renderQuestion();return}if(game.turn===0){game.turn=1;game.idx=0;show('handoff')}else summary()}
function formatAnswer(q,index){return index===null?'Nessuna risposta (tempo scaduto)':q.options[index]}
function summary(){clearInterval(interval);show('summary');$('battleType').textContent=game.a+' carri in attacco contro '+game.b+' carri in difesa · '+game.category;let wins=0;const details=$('details');details.replaceChildren();game.qs.forEach((q,i)=>{const a=game.answers[0][i],b=game.answers[1][i],attackerWin=a===q.correct&&b!==q.correct;if(!attackerWin)wins++;const box=document.createElement('div');box.className='result '+(attackerWin?'attack':'defense');const title=document.createElement('strong');title.className=attackerWin?'at':'df';title.textContent='Domanda '+(i+1)+' · '+(attackerWin?'Vince l’attacco':'Vince la difesa');box.appendChild(title);for(const text of [q.q,'Attacco: '+formatAnswer(q,a),'Difesa: '+formatAnswer(q,b),'Risposta corretta: '+q.options[q.correct]]){const p=document.createElement('p');p.textContent=text;box.appendChild(p)}details.appendChild(box)});const lost=losses(game.a,game.b,wins);$('score').innerHTML='<div><span>Perdite attacco</span><strong class="at">'+lost.attack+'</strong></div><div><span>Perdite difesa</span><strong class="df">'+lost.defense+'</strong></div>'}
$('start').addEventListener('click',start);$('next').addEventListener('click',next);$('defenderStart').addEventListener('click',renderQuestion);$('restart').addEventListener('click',()=>{clearInterval(interval);game=null;show('setup')});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));

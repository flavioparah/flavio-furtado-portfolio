const $=s=>document.querySelector(s);
const menu={
'Niguiri':[['Salmão',24,'Duas peças de salmão sobre arroz temperado com vinagre de arroz.'],['Atum',28,'Duas peças de atum com um toque de wasabi.'],['Peixe branco',26,'Duas peças com raspas de limão e flor de sal.']],
'Rolls':[['Salmão e avocado',46,'Oito peças de uramaki com pepino e gergelim tostado.'],['Tekkamaki',38,'Oito peças de atum enrolado em alga nori.'],['Shiitake',32,'Oito peças com cogumelos na manteiga e cebolinha.']],
'Combinados':[['Jardim',82,'12 peças · 4 niguiris, 4 sashimis de salmão e 4 uramakis.'],['Lián',148,'24 peças · 8 sashimis, 8 niguiris e 8 rolls do balcão.'],['Lótus',68,'12 peças vegetarianas · avocado, shiitake e pepino.']],
'Chás':[['Sencha',18,'Chá verde japonês de sabor fresco e vegetal.'],['Genmaicha',20,'Chá verde com arroz integral tostado.'],['Hojicha',22,'Chá verde torrado com notas de castanha.']]};
Object.entries(menu).forEach(([title,list],i)=>{
 const btn=document.createElement('button');btn.textContent=title;$('#tabs').append(btn);
 btn.onclick=()=>{
 document.querySelectorAll('#tabs button').forEach(b=>b.ariaPressed=String(btn===b));
 $('#dish').style.backgroundPosition=(i%2)*100+'% '+(i>>1)*100+'%';
 $('#dishes').innerHTML=list.map(([name,price,desc])=>'<article><span>R$ '+price+'</span><h3>'+name+'</h3><p>'+desc+'</p></article>').join('');
 };if(!i)btn.click()
});
const toggle=$('#toggle'),nav=$('nav'),dialog=$('dialog'),form=$('form'),date=$('#date');
toggle.onclick=()=>toggle.ariaExpanded=String(nav.classList.toggle('open'));
document.querySelector('header').addEventListener('click',e=>{if(!e.target.closest('#toggle')){nav.classList.remove('open');toggle.ariaExpanded='false'}});
document.querySelectorAll('button.book:not(form button)').forEach(b=>b.onclick=()=>dialog.showModal());
$('#close').onclick=()=>dialog.close();
const fmt=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
date.min=fmt(new Date());date.oninput=()=>date.setCustomValidity(new Date(date.value+'T12:00').getDay()===1?'Às segundas a casa fecha. Escolha outro dia.':'');
for(let i of [12,13,14,19,20,21,22])for(let half of ['00','30'])$('#hour').add(new Option(i+':'+half));
for(let i=1;i<=8;i++)$('#people').add(new Option(i));$('#people').value='2';
form.onsubmit=e=>{
 e.preventDefault();if(new Date(date.value+'T'+$('#hour').value)<=new Date()){date.setCustomValidity('Escolha um horário futuro.');date.reportValidity();date.setCustomValidity('');return}
 form.hidden=true;$('#summary').hidden=false;$('#summary p').textContent='Simulação para '+$('#people').value+ ' em '+date.value.split('-').reverse().join('/')+' às '+$('#hour').value+'. Nenhuma mesa foi reservada.'};
$('#summary button').onclick=()=>{form.hidden=false;$('#summary').hidden=true};
let audio;
$('#sound').onclick=()=>{
 if(!audio){audio=new AudioContext();let water=audio.createBuffer(1,audio.sampleRate*6,audio.sampleRate),data=water.getChannelData(0),v=0;
 for(let i=0;i<data.length;i++){v=.975*v+.019*(Math.random()-.5);data[i]=v*.58}
 let bed=audio.createBufferSource();bed.buffer=water;bed.loop=true;bed.connect(audio.destination);bed.start();
 function note(){let osc=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;osc.frequency.value=[220,247,294,330,370,440,494,588][Math.floor(Math.random()*8)];g.gain.value=0;g.gain.linearRampToValueAtTime(.039,t+.045);g.gain.exponentialRampToValueAtTime(.0001,t+4);osc.connect(g).connect(audio.destination);osc.start();osc.stop(t+4.1)}
 note();setInterval(()=>{if(audio.state==='running')note()},2400)}
 let on=$('#sound').ariaPressed!=='true';on?audio.resume():audio.suspend();$('#sound').ariaPressed=String(on);$('#sound span').textContent=on?'Desativar som':'Ativar som'
}
const bar=document.querySelector('header');
function backdrop(){
 const rect=document.querySelector('#cardapio').getBoundingClientRect();
 bar.style.background=rect.top<bar.offsetHeight&&rect.bottom>0?'#052421':''
 document.querySelector("#sound").style.visibility=rect.top<innerHeight-12&&rect.bottom>innerHeight-90?"hidden":"visible";
}
addEventListener('scroll',backdrop,{passive:true});backdrop();
function showBest(){
 try{
  const best=Number(localStorage.koiTrioBest)||0;
  $('.record').hidden=!best;$('.record').textContent='Seu recorde  ·  '+best+' pontos'
 }catch{}
}
showBest();
addEventListener('pageshow',showBest);
document.querySelectorAll('.gameLink').forEach(link=>link.addEventListener('click',()=>{
 try{sessionStorage.lianY=String(scrollY)}catch{}
}));
if(location.search==='?voltar'){
 history.replaceState(null,'',location.pathname);
 try{scrollTo({top:Number(sessionStorage.lianY)||0,behavior:'instant'})}catch{}
}

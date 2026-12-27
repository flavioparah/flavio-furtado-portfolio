const $=s=>document.querySelector(s);
const menu={
'Entradas':[['Har gow',42,'Pastéis de camarão no vapor, broto de bambu e gengibre.'],['Pepino ao alho',26,'Pepino quebrado, vinagre preto, alho e óleo de pimenta.'],['Pãezinhos de cebolinha',32,'Massa folhada na chapa com gergelim e cebolinha.']],
'Carnes':[['Pato de Pequim',148,'Pele crocante, panquecas finas, pepino e molho de ameixa.'],['Porco agridoce',78,'Lombo, abacaxi fresco e vinagre de arroz.'],['Frango kung pao',72,'Amendoim torrado, pimenta de Sichuan e cebolinha.']],
'Massas':[['Lámen de cogumelos',64,'Massa puxada à mão, shiitake e acelga chinesa.'],['Dan dan mian',68,'Porco, pasta de gergelim e óleo de pimenta.'],['Chow fun',76,'Talharim de arroz salteado na wok com carne e brotos.']],
'Chás':[['Jasmim',22,'Chá verde perfumado com flores de jasmim.'],['Oolong',28,'Folhas de torra leve com notas de orquídea.'],['Pu-erh',32,'Chá fermentado de Yunnan, de corpo intenso e notas terrosas.']]};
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

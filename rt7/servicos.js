'use strict';
// Valores ilustrativos para composição de preço. A tabela do instalador tem prioridade.
const templates=[
 ['Rede de proteção para sacada','m²',6,115.2,144,'rede',/sacada|varanda|rede|redes|protecao/],
 ['Rede de proteção para janela','m²',1,25,38,'rede',/janela/],
 ['Rede de proteção para gatos','m²',1,26,35,'rede',/gato|pet\b|pets\b|felino/],
 ['Rede de proteção para escada','m²',1,30,44,'rede',/escada|mezanino/],
 ['Rede de proteção para área externa','m²',1,27,38,'rede',/quintal|area externa|terraco/],
 ['Tela mosquiteira fixa','m²',1,32,45,'tela',/tela|mosquiteir|mosquit|ant[in -]*inseto/],
 ['Tela mosquiteira de correr','m²',1,46,58,'tela',/de correr|deslizante/],
 ['Tela mosquiteira removível','m²',1,36,42,'tela',/removivel|encaixe/],
 ['Tela mosquiteira magnética','m²',1,47,48,'tela',/magnetic|ima\b/],
 ['Porta mosquiteira','m²',1,55,70,'tela',/porta\b/],
 ['Troca de malha','m²',1,23,37,'tela',/troca (?:da |de )?(?:malha|tela|rede)|substituicao|trocar (?:a )?(?:malha|rede|tela)/],
 ['Troca de corda','m',1,3,6,'rede',/troca.*corda|trocar.*corda/],
 ['Revisão de fixadores','un',1,18,65,'ferramentas',/revisao|troca.*gancho|trocar.*gancho/],
 ['Manutenção de tela','un',1,35,75,'tela',/manutencao|reparo|conserto/],
 ['Visita técnica','un',1,0,70,'ferramentas',/visita tecnica/],
 ['Serviço personalizado','un',1,0,0,'calculo',/personalizado/]
];
const extraRows=[['Corda e fixadores por m²',4.8,'mat'],['Perfis e vedação por m²',28,'mat'],['Deslocamento por visita',40,'mo'],['Retirada por peça',60,'mo']];
const surprises=[['Retirada da rede antiga',60],['Visita adicional',50],['Substituição de perfil',45],['Ajuste da moldura',35],['Outro imprevisto',0]];

const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const fmt=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dateKey=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const plusDays=(day,count)=>{const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+Number(count));return dateKey(d)};
const brDate=d=>d?d.split('-').reverse().join('/'):'';
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function amount(value){
 const s=String(value).trim().replace(/\s|R\$/gi,'');
 if(!s)return 0;
 if(!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(s)&&!/^\d+\.\d{1,2}$/.test(s))return NaN;
 const n=Number(/^\d+\.\d{1,2}$/.test(s)?s:s.replaceAll('.','').replace(',','.'));
 return n<=99999999?n:NaN;
}
function parseBrief(text){
 let s=plain(text).replace(/\bmao[- ]de[- ]obra/g,'mao de obra').replace(/(\d+)\s*reais?\s+e\s+(\d{1,2})\s*centavos?/g,(_,a,b)=>a+','+b.padStart(2,'0')).replace(/(\d+)\s*cm\b/g,(_,v)=>String(Number(v)/100)).replace(/(\d+)\s*m\s*e\s*(\d+)\s*centimetros/g,'$1,$2').replace(/(\d+)\s*metros? e (\d+)\s*centimetros/g,'$1,$2');
 const words={zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,catorze:14,quatorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90,cem:100,cento:100,duzentos:200,trezentos:300,quatrocentos:400,quinhentos:500,seiscentos:600,setecentos:700,oitocentos:800,novecentos:900,mil:1000};
 const numbers=Object.keys(words).join('|');
 s=s.replace(new RegExp('\\b(?:'+numbers+')(?: e (?:'+numbers+'))+\\b','g'), phrase=>{const parts=phrase.split(' e ').map(w=>words[w]);return parts.every((n,i)=>n!=null&&(!i||parts[i-1]>=10&&parts[i-1]>n))?parts.reduce((a,b)=>a+b):phrase});
 s=s.replace(/\b[a-z]+\b/g,w=>Object.hasOwn(words,w)?words[w]:w).replace(/(\d+) reais? e (\d{1,2})(?: centavos?)?\b/g,(_,a,b)=>a+','+b.padStart(2,'0')).replace(/(\d+) metros? e mei[oa]\b/g,'$1,50').replace(/(\d+)\s*(?:metros?|m)?\s+(?:e|virgula)\s+(\d{1,2})\b/g,'$1,$2').replace(/(\d+)\s*m\s*(\d{2})\b/g,'$1,$2');
 const id=[14,11,12,13,10,6,8,7,9,5,2,3,4,1,0,15].find(i=>templates[i][6].test(s));
 s=s.replace(/(\d+)\s*(?:metros?\s*)?e mei[oa]\b/g,'$1,50').replace(/(\d+)\s*metros?\s+(\d\d)\b/g,'$1,$2');
 const dims=s.match(/(\d+(?:[.,]\d+)?)\s*(?:metros?|m)?\s*(?:x|×|por)\s*(\d+(?:[.,]\d+)?)/);
 const one=s.match(/(\d+(?:[.,]\d+)?)\s*(?:metros?\b|m²|m2|m\b|unidades?)/);
 const margin=s.match(/(?:margem|lucro)(?: de)?\s*(\d+(?:[.,]\d+)?)/)||s.match(/(\d+(?:[.,]\d+)?)\s*(?:%|por cento)\s*(?:de )?(?:margem|lucro)/);
 const client=text.match(/(?:cliente|para|pra)\s+(?:(?:a|o|dona|senhor|senhora|sr\.?|sra\.?)\s+)*(?!rede\b|tela\b|sacada\b|janela\b|porta\b|gatos?\b|pets?\b|varanda\b|instalar\b|troca\b|escada\b|mosquiteir[ao]\b|apartamento\b)([\p{L}]+(?:\s+(?!(?:de|com|sem|para|rede|tela|um|uma|dois|três|troca|quero|instalar|no|na|margem|valor|material)\b)[\p{L}]+){0,2})/iu);
 const costs={};
 // Ignore artigos soltos e aceite "o material ficou em R$..." no ditado.
 s=s.replace(/\b(ficou|deu|saiu|custou|custa|fica|foi|sai)(?: em| por)?\b/g,' custa ')
    .replace(/\b(reais?|real)\s+por\s+m\s+quadrado\b/g,'reais por metro quadrado').replace(/ +/g,' ');

 for(const [key,label] of Object.entries({mat:'materiais|material|malha',mo:'mao de obra|instalacao',tripCost:'deslocamento|frete|viagem',removeCost:'retirada|remocao',kitCost:'kit|acessorios|fixadores'})){
  const m=s.match(new RegExp('\\b(?:'+label+')\\b(?:\\s+(?:de|por|a|custa|custou|fica|sai|foi|em|no valor de|e|r))?\\s*[:=,]?\\s*(?:r?\\$\\s*)?(\\d+(?:[.,]\\d+)*)(?!\\d)(?!\\s*(?:metros?\\b|m²|m2|m\\b|x\\s*\\d|por\\s+\\d|%))'));
  if(!m)continue;
  const tail=s.slice(m.index+m[0].length);
  const unit=/^\s*(?:reais?|real)?\s*(?:por|o|ao|cada|\/)\s*(?:m²|m2|metros? quadrados?)/.test(tail);
  if(unit&&(!['mat','mo','kitCost'].includes(key)||templates[id]?.[1]!=='m²'))continue;
  costs[key]=amount(m[1]);
  if(unit)costs[key+'Unit']=true;
  if(/^\s*(?:reais?|real)?\s*(?:por|o|ao|cada|\/)\s*(?:m\b|metro\b)/.test(tail)&&!unit)costs[key]=null;
 }
 return {id,client:client?.[1]?.trim()||'',w:dims?amount(dims[1]):0,h:dims?amount(dims[2]):0,qty:one?amount(one[1]):0,margin:margin?amount(margin[1]):null,kit:costs.kitCost!=null||(!/sem (?:o )?(?:kit|acessorios|fixadores|perfil)/.test(s)&&/com (?:o )?(?:kit|acessorios|fixadores|perfil)/.test(s)),trip:costs.tripCost!=null||/com (?:o )?(?:deslocamento|frete)|incluir (?:a )?viagem/.test(s),remove:costs.removeCost!=null||/com retirada|retirar a |remover a /.test(s),...costs};
}
function totals(o){
 if(!(amount(o.qty)>0)||!o.rows.length||o.rows.some(r=>!(amount(r.qty)>0)||!String(r.price??'').trim()))return null;
 const raw=o.rows.map(r=>round(amount(r.qty)*amount(r.price)));
 const cost=round(raw.reduce((a,b)=>a+b,0)),margin=amount(o.margin);
 if(!isFinite(cost)||!isFinite(margin)||margin>=100||raw.some(n=>n<0))return null;
 const total=round(cost/(1-margin/100));
 const prices=raw.map(n=>round(n/(1-margin/100)));
 if(cost>0){const i=raw.indexOf(Math.max(...raw));prices[i]=round(prices[i]+total-prices.reduce((a,b)=>a+b,0))}
 const sum=t=>round(o.rows.reduce((v,r,i)=>v+(r.kind===t?prices[i]:0),0));
 return {cost,total,profit:round(total-cost),prices,mat:sum('mat'),mo:sum('mo'),extra:sum('extra')};
}

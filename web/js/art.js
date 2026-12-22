const paths={
home:'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
book:'M12 6Q9 3 2 4v15q6-1 10 2 4-3 10-2V4Q16 3 12 6v15',
repeat:'M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l4 2',
stats:'M4 20V10h4v10zM10 20V4h4v16zM16 20V7h4v13z',
back:'M20 12H4m7-7-7 7 7 7',arrow:'M4 12h16m-7-7 7 7-7 7',
next:'M9 5l7 7-7 7',check:'m4 12 5 5L20 6',close:'M5 5l14 14M19 5 5 19',
sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
play:'M6 4 20 12 6 20Z',print:'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1',
flag:'M5 22V3q4-2 8 0t8 0v10q-4 2-8 0t-8 0',
gear:'M9 3l1-2h4l1 3 2 1 3-.3 2 3.6-2 2v3l2 2-2 4-3-.3-2 1-1 3h-4l-1-3-2-1-3 .3-2-4 2-2v-3l-2-2 2-3.6L7 5Z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
game:'M6 6h12q3 0 4 10t-7 1H9Q1 26 2 16T6 6ZM5 12h5m-2.5-2.5v5M15 13h.1m2.9-2h.1',
star:'M12 2l3.3 6.5L22 10l-5 5 1 7-6-3.5L6 22l1-7-5-5 7-1.5Z',
};
const icon=(k,s=23)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="${['star','play','flag'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.1" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
const svg=(w,h,body)=>`<svg aria-hidden="true" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const grad=(id,a,b)=>`<linearGradient x2="0" y2="1" id="${id}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const g=(x,y,s,b,r=0)=>`<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${b}</g>`;
const el=(x,y,w,h,c)=>`<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}"/>`;
const path=(c,d)=>`<path fill="${c}" d="${d}"/>`;
const line=(c,w,d)=>`<path stroke="${c}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const mirror=b=>b+'<g transform="scale(-1 1)">'+b+'</g>';
const brown='#442f30',cream='#fff8df';
const head=mirror(path('#eb6326','M-91 -14 Q-115 -122 -93 -116 Q-58 -111 -23 -66Z')+path('#ffb88c','M-85 -27 Q-99 -108 -84 -95 L-43 -55Z'))+
path('#ff8e32','M-96 -9Q-89 -81 0 -80Q89 -81 96 -9L110 4L98 7L106 15Q75 64 0 65Q-75 64 -106 15L-98 7L-110 4Z')+
path(cream,'M-102 12Q-61 -6 -26 13Q0 28 26 13Q61 -6 102 12Q82 64 0 65Q-82 64 -102 12')+
mirror(el(43,0,8.2,12,brown)+el(41,-4,2.8,3.4,'white')+el(64,19,13,7,'#ffa38b')+line('#aa481b',5,'M34 -26q7 -6 15 -2'))+
path(brown,'M-22 27Q-1 41 22 27Q17 52 0 52Q-17 52 -22 27')+path('#ff7777','M-13 45Q0 36 13 45Q0 56 -13 45')+
path(brown,'M-12 17Q-11 10 0 11T12 17Q0 33 -12 17')+el(-4,15,3,1.7,'#ae806d')+
path('#ff8e32','M-29 -72q3-21 27-23l-5 12q12-11 29-9l-5 18');
const logo=svg(224,190,g(112,120,1,head));
const fox=path('#ff8428','M54 143C133 175 102 88 184 65Q172 96 186 124Q197 221 47 180Z')+
path(cream,'M130 113Q150 77 184 65Q172 96 186 124L163 115L164 136L145 113L137 128Z')+
'<rect x="19" y="54" width="90" height="115" rx="28" fill="#267b82"/><rect x="65" y="88" width="47" height="65" rx="14" fill="#40b9b3"/>'+
mirror(el(35,180,24,20,'#90492b')+el(36,166,21,20,'#f77529'))+
el(0,112,69,75,'#f87a25')+el(-6,123,45,58,cream)+
line('#f7822d',33,'M-45 98Q-93 94 -110 55')+
g(-115,48,1,el(0,0,22,25,'#97442e')+el(0,4,12,10,'#ffbc92')+[-1,0,1].map(i=>el(i*12,-13+4*i*i,4,5,'#ffbc92')).join(''),-23)+
path('#128793','M-12 74Q9 103 47 99L39 81L71 78L30 58Z')+
line('#24b6b1',25,'M-58 53Q-9 82 61 52')+
g(0,0,1,head,-7)+
g(-23,130,1,path('#e1b76e','M-61-36L-18-21L23-38L65-21V43L21 32L-18 48L-61 34Z')+path('#fff0b2','M-61-41L-18-26L23-43L65-26V38L21 27L-18 43L-61 29Z')+path('#ffda84','M-18-26L23-43L21 27L-18 43Z')+
'<path d="M-45 16Q-52-24-14-4T42-6" stroke="#b08048" stroke-width="4" stroke-dasharray="6 5" fill="none"/>'+line('#e95039',5,'M36-14l14 14m0-14L36 0'),-5)+
line('#ff872b',30,'M58 92Q69 122 39 133')+el(33,134,20,16,'#9e4d2b');
const tree=(x,y,s,c='#36a579')=>g(x,y,s,line('#94794b',9,'M0 0v-40')+path(c,'M-5-127Q0-138 6-127L33-79Q36-73 19-74L42-48Q46-40 26-42L51-17Q54-8 0-9T-51-17L-26-42Q-46-40-42-48L-19-74Q-36-73-33-79Z'));
const cloud=path('#fff','M-62 0q0-16 25-17a32 32 0 0 1 62-6q29-8 32 12q14 0 16 11Z');
const flower=(x,y,s,c)=>g(x,y,s,Array.from({length:5},(_,i)=>g(0,0,1,el(0,-7,4.8,6,c),i*72)).join('')+el(0,0,4,4,'#ffbd31'));
const landscape=svg(1200,380,grad('sky','#98e3f8','#e2fbef')+grad('grass','#bbeb7a','#78d277')+
'<rect width="1200" height="380" fill="url(#sky)"/>'+
el(1038,97,54,54,'#fff094')+el(1038,97,44,44,'#ffdc5b')+
'<g opacity=".78">'+g(40,83,1.2,cloud)+g(422,129,.75,cloud)+g(657,57,.52,cloud)+g(1145,120,1.24,cloud)+'</g>'+
path('#87d9cb','M250 264 Q450 164 536 189Q658 13 754 191L956 225Q1031 141 1089 183Q1179 108 1240 130V380H0Z')+
path('#eafff8','M589 129Q659 63 713 135L678 126L652 141L630 125Z')+
path('#5ec8aa','M0 220Q100 130 218 216T612 221T1010 216Q1130 177 1200 192V380H0Z')+
tree(24,275,1.05)+tree(533,267,.61)+tree(576,257,.9)+tree(718,245,.6)+tree(1087,246,.94)+tree(1150,256,1.45,'#239478')+tree(1200,262,1.2)+
path('#a0df70','M0 248Q160 210 391 250T781 244Q1000 198 1200 251V380H0Z')+
path('url(#grass)','M0 265Q229 253 465 287T850 276Q1050 246 1200 271V380H0Z')+
path('#ffe69f','M649 241C469 286 921 285 527 380H743C943 275 508 283 663 241')+
g(656,226,.77,'<rect x="-47" y="-42" width="91" height="66" rx="5" fill="#ffedb8"/>'+line('#ba6c44',15,'M27-50v-33')+path('#f87844','M-64-35L-5-94Q0-99 6-94L64-35Z')+path('#ad6942','M-12 24V1A12 12 0 0 1 12 1V24Z')+mirror(el(29,-14,8,9,'#58c7cf')))+
'<path d="M395 32Q458 114 507 71C554 26 475 27 506 79Q545 129 594 74" stroke="white" stroke-width="4" stroke-dasharray="7 9" fill="none"/>'+
g(601,67,.86,path('#fff','M-34-14L41-21L-3 25L-9 6Z')+path('#54b7de','M-9 6L41-21L0 12L-6 21Z'),-12)+
el(910,336,148,17,'#68bf63')+g(884,158,.91,fox)+
Array.from({length:56},(_,i)=>((i*397)%1201>500&&(i*397)%1201<1000)?'':g((i*397)%1201,300+(i*53)%84,.42+i%4*.17,line('#5fc471',4,'M-6-8L0 0 5-8'))).join('')+
[[-30,395,95],[64,398,53],[1217,378,120],[1102,414,80]].map(([x,y,r])=>el(x,y,r,r,'#39ad75')).join('')+
[[54,350,1.1],[94,374,.85],[368,328,.7],[426,352,1.04],[513,330,.8],[759,355,.66],[1039,347,.9],[1136,332,1.3],[1180,307,.8],[1101,364,.78]].map(([x,y,s],i)=>flower(x,y,s,i%3?'white':'#ff9559')).join('')+
g(510,205,.64,path('#ff8e6b','M0 0Q-52-58-33-1Q-22 28 0 10Q33 21 32-8Q24-48 0 0')+line('#965848',5,'M0-4v18'),-16));
const cardArt=svg(160,136,g(54,66,1,'<rect x="-40" y="-51" width="80" height="102" rx="14" fill="#278c83"/><rect x="-40" y="-56" width="80" height="102" rx="14" fill="#36c2ae" stroke="white" stroke-width="5"/><text x="0" y="12" text-anchor="middle" font-family="Arial" font-weight="900" font-size="47" fill="white">A</text>',-16)+g(107,75,1,'<rect x="-39" y="-48" width="78" height="98" rx="13" fill="#ceb88f"/><rect x="-39" y="-53" width="78" height="98" rx="13" fill="#fffef0"/>'+el(-10,0,18,22,'#ff6659')+el(10,0,18,22,'#ff6659')+line('#916042',4,'M0-15l4-16')+el(-6,-28,10,5,'#54c876')+el(-16,-5,4,6,'#ffb7a0'),15));
const soundArt=svg(160,136,line('#6552b8',19,'M25 84V66a55 55 0 1 1 110 0V84')+line('#ad8efa',12,'M25 81V66a55 55 0 1 1 110 0V81')+g(80,84,1,mirror(g(51,5,1,'<rect width="33" height="56" x="-16" y="-28" rx="16" fill="#715bc6"/><rect width="21" height="57" x="-5" y="-30" rx="10" fill="#ac8cfc"/>',12))+g(0,-5,1,path('#ff9e40','M-13-23L20-31V6H14V-18L-7-13V15H-13Z')+el(-18,14,11,9,'#ff9e40')+el(9,6,11,9,'#ff9e40'),-5)));
const block=(x,y,c,d,t,r)=>g(x,y,1,`<rect x="-30" y="-26" width="60" height="62" rx="11" fill="${d}"/><rect x="-30" y="-31" width="60" height="60" rx="11" fill="${c}"/><text font-size="42" text-anchor="middle" y="14" fill="white" font-family="Arial" font-weight="bold">${t}</text>`,r);
const spellArt=svg(160,136,block(50,96,'#48bada','#2d9ac4','B',-6)+block(113,96,'#ff9064','#eb6643','C',8)+block(79,38,'#ffc444','#ef9837','A',-10));

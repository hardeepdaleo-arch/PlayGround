(() => {
  'use strict';
  const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
  const mini = document.querySelector('#minimap'), mctx = mini.getContext('2d');
  const $ = (s) => document.querySelector(s);
  const world = {w: 2800, h: 2000};
  const roadsX = [650, 1400, 2150], roadsY = [540, 1120, 1700];
  const roadW = 116;
  const player = {x: 1360, y: 1048, angle: 0, inCar: false, car: null};
  const buildings = [
    {name:'Citizens Bank',type:'bank',x:790,y:180,w:245,h:245,color:'#988a73',sign:'CITIZENS'},
    {name:'The Daily Grind',type:'cafe',x:1110,y:220,w:190,h:155,color:'#a86e4b',sign:'DAILY GRIND'},
    {name:'Mercer Auto',type:'garage',x:1510,y:205,w:290,h:200,color:'#657d78',sign:'MERCER AUTO'},
    {name:'Lucky Mart',type:'market',x:1850,y:170,w:220,h:205,color:'#b98152',sign:'LUCKY MART'},
    {name:'The Cut',type:'salon',x:2250,y:205,w:240,h:190,color:'#947b8b',sign:'THE CUT'},
    {name:'County Records',type:'office',x:235,y:690,w:280,h:245,color:'#8a9a88',sign:'COUNTY RECORDS'},
    {name:'Palm Hotel',type:'hotel',x:770,y:705,w:255,h:280,color:'#9e7e64',sign:'PALM HOTEL'},
    {name:'Pawn & Found',type:'pawn',x:1110,y:740,w:200,h:185,color:'#9c8353',sign:'PAWN & FOUND'},
    {name:'Neon Noodle',type:'restaurant',x:1510,y:700,w:260,h:205,color:'#bd6953',sign:'NEON NOODLE'},
    {name:'County Lockup',type:'prison',x:1835,y:670,w:270,h:280,color:'#667674',sign:'COUNTY LOCKUP'},
    {name:'Vernon Pharmacy',type:'market',x:2240,y:730,w:235,h:190,color:'#6f9b84',sign:'PHARMACY'},
    {name:'Southside Studio',type:'business',x:220,y:1270,w:275,h:220,color:'#9b765c',sign:'SOUTHSIDE STUDIO'},
    {name:'Jaybird Garage',type:'garage',x:770,y:1315,w:250,h:220,color:'#647a83',sign:'JAYBIRD GARAGE'},
    {name:'Corner Store',type:'market',x:1110,y:1300,w:210,h:185,color:'#bf8652',sign:'CORNER STORE'},
    {name:'Vernon Social Club',type:'club',x:1510,y:1270,w:285,h:220,color:'#8b6d81',sign:'VERNON SOCIAL'},
    {name:'Safehouse',type:'safehouse',x:1840,y:1320,w:220,h:185,color:'#78917b',sign:'SAFEHOUSE'},
    {name:'Coastline Credit',type:'bank',x:2250,y:1275,w:265,h:220,color:'#8b8a72',sign:'COASTLINE'},
    {name:'Pier 9 Warehouse',type:'warehouse',x:250,y:1770,w:370,h:165,color:'#817967',sign:'PIER 9'},
    {name:'Vernon Motors',type:'garage',x:800,y:1780,w:290,h:155,color:'#6a8182',sign:'VERNON MOTORS'},
    {name:'Riverside Deli',type:'cafe',x:1150,y:1780,w:230,h:155,color:'#aa795c',sign:'RIVERSIDE DELI'},
    {name:'County Courthouse',type:'office',x:1510,y:1770,w:300,h:165,color:'#918b7a',sign:'COURTHOUSE'},
    {name:'The Hideout',type:'safehouse',x:1900,y:1780,w:230,h:155,color:'#708471',sign:'THE HIDEOUT'},
    {name:'Metro Mall',type:'business',x:2250,y:1770,w:390,h:165,color:'#817b91',sign:'METRO MALL'}
  ];
  buildings.forEach((b,i)=>{b.id=i;b.doorX=b.x+b.w/2;b.doorY=b.y+b.h+7;});
  const cars = [];
  for(let i=0;i<17;i++){
    const x=180+(i*347)%2500, y=70+(i*227)%1860;
    if(buildings.some(b=>x>b.x-30&&x<b.x+b.w+30&&y>b.y-30&&y<b.y+b.h+30))continue;
    cars.push({x,y,angle:(i%2?0:Math.PI/2),color:['#c2b889','#547779','#a76555','#d1d0b2','#63768c'][i%5],stolen:false});
  }
  const people=[];
  for(let i=0;i<32;i++) people.push({x:120+(i*179)%2550,y:90+(i*271)%1800,phase:i*.8,color:['#d89162','#6b9c83','#be8192','#d0bc78','#8399b6'][i%5],speed:.2+(i%4)*.04});
  const keys=new Set();
  let cash=2450, heat=0, wantedTimer=0, jailedUntil=0, toastTimer=0, gameStarted=false, paused=false, cops=[];
  let nearby=null, currentInterior=null, currentAction=null, actionProgress=0, actionCooldown=0, phonePage='home';
  let mission=null, missionDone=0, upgrades={phone:false,shoes:false,plates:false}, ownedBusinesses=0;
  let clockMinutes=21*60+14, lastTick=performance.now(), lastSecond=0, soundOn=true, playerCar=null;
  let viewW=innerWidth,viewH=innerHeight,dpr=1,camera={x:0,y:0};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const money=(n)=>'$'+Math.floor(n).toLocaleString('en-US');
  function resize(){dpr=Math.min(devicePixelRatio||1,2);viewW=innerWidth;viewH=innerHeight;canvas.width=Math.floor(viewW*dpr);canvas.height=Math.floor(viewH*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener('resize',resize);resize();
  function notify(text){const t=$('#toast');t.textContent=text;t.classList.add('show');toastTimer=2300}
  function updateHUD(){
    $('#cash').textContent=money(cash);$('#level').textContent=String(1+Math.floor(missionDone/3)).padStart(2,'0');
    const stars=$('#stars').children;for(let i=0;i<5;i++)stars[i].classList.toggle('active',heat>i*20);
    $('#heatBar').style.width=heat+'%';$('#heatText').textContent=heat?['','LOW PROFILE','EYES ON YOU','POLICE ALERT','MANHUNT','MAXIMUM'][Math.min(5,Math.ceil(heat/20))]:'CLEAN';
    if(mission){$('#objectiveTitle').textContent=mission.title;$('#objectiveText').textContent=mission.status==='active'?`Head to ${mission.target.name} · ${money(mission.pay)} reward`:'Job complete. Pick another lead on your phone.'}
    else if(heat>0){$('#objectiveTitle').textContent='Lay low.';$('#objectiveText').textContent='Lose the tail. Keep moving, or duck into a safehouse.'}
    else{$('#objectiveTitle').textContent=ownedBusinesses?'Build your empire.':'Make this city yours.';$('#objectiveText').textContent=ownedBusinesses?`${ownedBusinesses} business${ownedBusinesses===1?'':'es'} owned · passive income rolling in.`:'Explore downtown. Every marked doorway leads somewhere.'}
  }
  function streetAt(x,y){const horiz=roadsY.reduce((a,b)=>Math.abs(y-b)<Math.abs(y-a)?b:a,roadsY[0]);const vert=roadsX.reduce((a,b)=>Math.abs(x-b)<Math.abs(x-a)?b:a,roadsX[0]);if(Math.abs(x-vert)<Math.abs(y-horiz))return x<vert?'EAST VERNON AVE':'SOUTH VERNON AVE';return y<horiz?'NORTH VERNON ST':y>roadsY[1]?'HARBOR STREET':'MARKET STREET'}
  function formatTime(){const h=Math.floor(clockMinutes/60)%24,m=Math.floor(clockMinutes%60);return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`}
  function drawWorld(){
    const sx=Math.floor(camera.x/100)*100,sy=Math.floor(camera.y/100)*100;
    ctx.fillStyle='#596d56';ctx.fillRect(0,0,world.w,world.h);
    // block lots and planted street verges
    for(let x=0;x<world.w;x+=100)for(let y=0;y<world.h;y+=100){const n=((x*17+y*31)%11);ctx.fillStyle=n<3?'#5d705b':n<7?'#60735c':'#62745e';ctx.fillRect(x,y,100,100);if((x+y)%300===0){ctx.fillStyle='#718064';ctx.fillRect(x+9,y+13,17,12)}}
    for(const x of roadsX){ctx.fillStyle='#b2aa91';ctx.fillRect(x-roadW/2-13,0,roadW+26,world.h);ctx.fillStyle='#424a47';ctx.fillRect(x-roadW/2,0,roadW,world.h);ctx.fillStyle='#c1b89e';ctx.fillRect(x-roadW/2,0,4,world.h);ctx.fillRect(x+roadW/2-4,0,4,world.h);ctx.fillStyle='#b6aa8b';ctx.fillRect(x-roadW/2+6,0,2,world.h);ctx.fillRect(x+roadW/2-8,0,2,world.h);ctx.fillStyle='#8f9786';ctx.fillRect(x-1,0,2,world.h);for(let y=0;y<world.h;y+=49){ctx.fillStyle='#d0c9ae';ctx.fillRect(x-2,y,4,23)}}
    for(const y of roadsY){ctx.fillStyle='#b2aa91';ctx.fillRect(0,y-roadW/2-13,world.w,roadW+26);ctx.fillStyle='#424a47';ctx.fillRect(0,y-roadW/2,world.w,roadW);ctx.fillStyle='#c1b89e';ctx.fillRect(0,y-roadW/2,world.w,4);ctx.fillRect(0,y+roadW/2-4,world.w,4);ctx.fillStyle='#b6aa8b';ctx.fillRect(0,y-roadW/2+6,world.w,2);ctx.fillRect(0,y+roadW/2-8,world.w,2);ctx.fillStyle='#8f9786';ctx.fillRect(0,y-1,world.w,2);for(let x=0;x<world.w;x+=49){ctx.fillStyle='#d0c9ae';ctx.fillRect(x,y-2,23,4)}}
    // crosswalks
    for(const x of roadsX)for(const y of roadsY){ctx.fillStyle='#d0c9ae';for(let i=0;i<7;i++){ctx.fillRect(x-57+i*17,y-66,9,18);ctx.fillRect(x-57+i*17,y+48,9,18);ctx.fillRect(x-66,y-57+i*17,18,9);ctx.fillRect(x+48,y-57+i*17,18,9)}}
    // parked cars, traffic lights and trees
    for(const c of cars)drawCar(c,false);
    for(let x=75;x<world.w;x+=184)for(let y=95;y<world.h;y+=191){if(Math.abs((x%750)-650)<100||Math.abs((y%580)-540)<100)continue;const nearBuilding=buildings.some(b=>x>b.x-35&&x<b.x+b.w+35&&y>b.y-35&&y<b.y+b.h+35);if(!nearBuilding)drawTree(x,y)}
    for(const b of buildings)drawBuilding(b);
    // little sidewalk props
    for(let x=120;x<world.w;x+=307){for(let y=110;y<world.h;y+=397){if(roadsX.some(r=>Math.abs(r-x)<125)||roadsY.some(r=>Math.abs(r-y)<125))continue;ctx.fillStyle='#8d7c60';ctx.fillRect(x,y,11,22);ctx.fillStyle='#c6b994';ctx.fillRect(x+2,y+3,7,4)}}
    people.forEach(drawPerson);
    for(const b of buildings) if(mission&&mission.status==='active'&&b.id===mission.target.id)drawMarker(b.doorX,b.doorY-15,'$');
    if(heat>0)drawPolice();
    if(player.inCar&&playerCar)drawCar(playerCar,true);
    drawPlayer();
  }
  function drawTree(x,y){ctx.fillStyle='#26392d';ctx.beginPath();ctx.ellipse(x+3,y+5,17,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#789064';ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#91a272';ctx.beginPath();ctx.arc(x-4,y-4,7,0,Math.PI*2);ctx.fill();ctx.fillStyle='#5c513d';ctx.fillRect(x-2,y+6,4,10)}
  function drawBuilding(b){
    ctx.fillStyle='#28332b55';ctx.fillRect(b.x+9,b.y+12,b.w,b.h);ctx.fillStyle='#b4a98d';ctx.fillRect(b.x-8,b.y-8,b.w+16,b.h+16);
    ctx.fillStyle=b.color;ctx.fillRect(b.x,b.y,b.w,b.h);
    ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(b.x+8,b.y+8,b.w-16,5);
    ctx.fillStyle='rgba(16,25,22,.22)';ctx.fillRect(b.x+7,b.y+b.h-24,b.w-14,17);
    // rooftop equipment and windows
    for(let i=0;i<Math.floor(b.w/48);i++){const wx=b.x+22+i*42;ctx.fillStyle='#364941';ctx.fillRect(wx,b.y+31,24,22);ctx.fillStyle='#91a58b';ctx.fillRect(wx+3,b.y+34,18,15);ctx.fillStyle='#c4b892';ctx.fillRect(wx+11,b.y+34,2,15)}
    ctx.fillStyle='#202d28';ctx.fillRect(b.x+b.w/2-46,b.y+11,92,20);ctx.fillStyle='#e6dba9';ctx.font='bold 9px "DM Mono"';ctx.textAlign='center';ctx.fillText(b.sign,b.x+b.w/2,b.y+25);
    // front door is south-facing
    ctx.fillStyle='#25352f';ctx.fillRect(b.doorX-12,b.y+b.h-31,24,31);ctx.fillStyle='#a9c48b';ctx.fillRect(b.doorX-8,b.y+b.h-26,16,18);ctx.fillStyle='#ecdc9e';ctx.fillRect(b.doorX+5,b.y+b.h-17,2,2);
    ctx.fillStyle='#d8cfb2';ctx.fillRect(b.doorX-20,b.doorY+1,40,2);
    if(['bank','pawn','market','salon','garage','safehouse','cafe','restaurant','business','prison','office'].includes(b.type)){ctx.fillStyle='#e6ff84';ctx.beginPath();ctx.arc(b.doorX+30,b.doorY,3,0,7);ctx.fill();}
  }
  function drawCar(c,hero){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.angle||0);ctx.fillStyle='#1d2725aa';ctx.fillRect(-23,-8,52,22);ctx.fillStyle=c.color;ctx.fillRect(-25,-11,50,21);ctx.fillStyle='#273a3a';ctx.fillRect(-13,-9,23,17);ctx.fillStyle='#9db8ad';ctx.fillRect(-11,-8,8,6);ctx.fillRect(0,-8,8,6);ctx.fillStyle='#f1dda1';ctx.fillRect(22,-8,3,5);ctx.fillStyle='#c97d68';ctx.fillRect(22,2,3,5);ctx.fillStyle='#1b2221';ctx.fillRect(-17,-13,10,3);ctx.fillRect(10,-13,10,3);ctx.fillRect(-17,10,10,3);ctx.fillRect(10,10,10,3);if(hero){ctx.strokeStyle='#d9ff72';ctx.lineWidth=1.5;ctx.strokeRect(-28,-14,56,29)}ctx.restore()}
  function drawPerson(p){ctx.fillStyle='#25332a99';ctx.beginPath();ctx.ellipse(p.x,p.y+5,7,4,0,0,7);ctx.fill();ctx.fillStyle='#d9c2a0';ctx.beginPath();ctx.arc(p.x,p.y-7,4,0,7);ctx.fill();ctx.fillStyle=p.color;ctx.fillRect(p.x-4,p.y-4,8,11);ctx.strokeStyle='#28352f';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-2,p.y+6);ctx.lineTo(p.x-3,p.y+11);ctx.moveTo(p.x+2,p.y+6);ctx.lineTo(p.x+3,p.y+11);ctx.stroke()}
  function drawPlayer(){if(player.inCar)return;ctx.fillStyle='#15231b88';ctx.beginPath();ctx.ellipse(player.x,player.y+6,9,5,0,0,7);ctx.fill();ctx.fillStyle='#f2c8a1';ctx.beginPath();ctx.arc(player.x,player.y-8,5,0,7);ctx.fill();ctx.fillStyle='#d9ff72';ctx.fillRect(player.x-5,player.y-4,10,12);ctx.fillStyle='#17241d';ctx.fillRect(player.x-4,player.y+7,3,6);ctx.fillRect(player.x+2,player.y+7,3,6);ctx.fillStyle='#14221a';ctx.fillRect(player.x-5,player.y-12,10,3);ctx.strokeStyle='#f6f7e9';ctx.lineWidth=1;ctx.beginPath();ctx.arc(player.x,player.y,12,0,7);ctx.stroke()}
  function drawMarker(x,y,t){const pulse=(Math.sin(performance.now()/220)+1)*.5;ctx.strokeStyle=`rgba(217,255,114,${.55+pulse*.4})`;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y-15,10+pulse*5,0,7);ctx.stroke();ctx.fillStyle='#d9ff72';ctx.font='bold 11px "DM Mono"';ctx.textAlign='center';ctx.fillText(t,x,y-11)}
  function drawPolice(){for(const c of cops){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.angle);ctx.fillStyle='#25333b';ctx.fillRect(-23,-11,46,21);ctx.fillStyle='#8aa1a3';ctx.fillRect(-12,-9,22,17);ctx.fillStyle=performance.now()%600<300?'#fc514d':'#4bb9ff';ctx.fillRect(-5,-14,10,4);ctx.restore()}}
  function render(){
    camera.x=clamp(player.x-viewW/2,0,world.w-viewW);camera.y=clamp(player.y-viewH/2,0,world.h-viewH);
    ctx.clearRect(0,0,viewW,viewH);ctx.save();ctx.translate(-camera.x,-camera.y);drawWorld();ctx.restore();
    // twilight wash, lightly cinematic
    const wash=ctx.createLinearGradient(0,0,0,viewH);wash.addColorStop(0,'rgba(15,27,30,.05)');wash.addColorStop(1,'rgba(10,20,17,.16)');ctx.fillStyle=wash;ctx.fillRect(0,0,viewW,viewH);
    // slight central light around player
    const px=player.x-camera.x,py=player.y-camera.y;const g=ctx.createRadialGradient(px,py,25,px,py,240);g.addColorStop(0,'rgba(255,240,190,.055)');g.addColorStop(1,'rgba(10,18,15,0)');ctx.fillStyle=g;ctx.fillRect(0,0,viewW,viewH);
    drawMinimap();
  }
  function drawMinimap(){
    const w=mini.width,h=mini.height,sx=w/world.w,sy=h/world.h;mctx.fillStyle='#34473b';mctx.fillRect(0,0,w,h);mctx.fillStyle='#414a47';
    roadsX.forEach(x=>mctx.fillRect((x-roadW/2)*sx,0,roadW*sx,h));roadsY.forEach(y=>mctx.fillRect(0,(y-roadW/2)*sy,w,roadW*sy));
    buildings.forEach(b=>{mctx.fillStyle=b.type==='bank'?'#c49b63':b.type==='prison'?'#87949a':'#8e9a80';mctx.fillRect(b.x*sx,b.y*sy,b.w*sx,b.h*sy)});
    if(mission&&mission.status==='active'){mctx.fillStyle='#ffb958';mctx.beginPath();mctx.arc(mission.target.doorX*sx,mission.target.doorY*sy,3.5,0,7);mctx.fill()}
    if(heat>0){mctx.fillStyle='#ff6464';mctx.beginPath();mctx.arc((player.x+70)*sx,(player.y-55)*sy,3,0,7);mctx.fill()}
    mctx.fillStyle='#d9ff72';mctx.beginPath();mctx.arc(player.x*sx,player.y*sy,4,0,7);mctx.fill();mctx.strokeStyle='rgba(217,255,114,.4)';mctx.beginPath();mctx.arc(player.x*sx,player.y*sy,7,0,7);mctx.stroke();
  }
  function closeEnoughBuilding(b){return Math.hypot(player.x-b.doorX,player.y-b.doorY)<47}
  function updateNearby(){
    nearby=null;
    if(!currentInterior){for(const b of buildings){if(closeEnoughBuilding(b)){nearby={kind:'building',item:b,label:b.name};break}}
      if(!nearby&&mission&&mission.status==='active'&&Math.hypot(player.x-mission.target.doorX,player.y-mission.target.doorY)<48)nearby={kind:'mission',item:mission.target,label:mission.explore?'WAYPOINT REACHED':'COMPLETE DELIVERY'};
      if(!nearby&&!player.inCar){const car=cars.find(c=>!c.stolen&&dist(player,c)<28);if(car)nearby={kind:'car',item:car,label:'VEHICLE'}}
    }
    const card=$('#nearbyCard'),prompt=$('#actionPrompt');
    if(nearby){card.classList.remove('hidden');$('#nearbyName').textContent=nearby.label.toUpperCase();prompt.classList.remove('hidden');$('#actionTitle').textContent=nearby.kind==='building'?'ENTER '+nearby.label.toUpperCase():nearby.kind==='car'?'ENTER VEHICLE':nearby.label;$('#actionSub').textContent=nearby.kind==='building'?'PRESS E TO ENTER':nearby.kind==='car'?'PRESS F TO TAKE THE WHEEL':'PRESS E TO COMPLETE';$('#actionPercent').textContent=nearby.kind==='car'?'F':'E'}else{card.classList.add('hidden');prompt.classList.add('hidden')}
    $('#streetName').textContent=streetAt(player.x,player.y);$('#coords').textContent=`NC / ${String(Math.floor(player.x/700)+1).padStart(2,'0')}`;
  }
  function enterInterior(b){currentInterior=b;$('#interiorType').textContent=b.type.toUpperCase()+' · PUBLIC ACCESS';$('#interiorTitle').textContent=b.name.toUpperCase();$('#interiorDesc').textContent=interiorDescription(b);$('#interiorOverlay').classList.remove('hidden');renderInteriorActions();paused=true}
  function interiorDescription(b){const d={bank:'The lobby is quiet. A teller watches the door while the vault hums behind reinforced glass.',cafe:'Warm lights, fresh coffee, and a bulletin board full of neighborhood leads.',garage:'A couple of mechanics are on shift. Good place to upgrade your ride.',market:'A late-night stop for supplies, side work, and a little opportunity.',salon:'Fresh cut, fresh start. The neighborhood regulars know everything.',pawn:'Bring a little luck. The owner buys valuables and hears useful rumors.',prison:'County Lockup. Keep your head down, serve your time, then walk out clean.',safehouse:'Your own quiet corner. The heat drops faster when you lay low here.',business:'A bright storefront with a lot of potential. Could be yours.',hotel:'A place to rest, take stock, and let the night pass.',office:'The city runs through here. Clean work is still work.',restaurant:'A bustling neighborhood kitchen. Ask around for a delivery run.',club:'Music up, lights low. Word travels fast in a room like this.',warehouse:'A cavernous old depot by the waterfront.',pawn:'A neighborhood counter with a big-city appetite.'};return d[b.type]||'A local spot in the heart of Neon County.'}
  function addInteriorAction(title,sub,label,action,disabled=false){const row=document.createElement('div');row.className='interior-action';row.innerHTML=`<div><strong>${title}</strong><small>${sub}</small></div><button ${disabled?'disabled':''}>${label}</button>`;row.querySelector('button').addEventListener('click',action);$('#interiorContent').append(row)}
  function renderInteriorActions(){
    const b=currentInterior,el=$('#interiorContent');el.innerHTML='';
    if(b.type==='bank'){
      addInteriorAction('Vault run','A high-risk grab. The city will notice.','START',()=>runHeist(),heat>=90);
      addInteriorAction('Teller shift','Earn a little clean cash. No strings attached.','WORK',()=>{cash+=180;notify('Shift complete · +$180');updateHUD()});
    }else if(b.type==='market'||b.type==='pawn'||b.type==='salon'||b.type==='cafe'||b.type==='restaurant'||b.type==='club'){
      addInteriorAction('Quick score','Grab the till and get out. Heat goes up.','TAKE CASH',()=>robStore(),heat>=95);
      addInteriorAction(b.type==='cafe'||b.type==='restaurant'?'Courier run':'Neighborhood errand','Pick up a paid job on your phone.','OPEN JOBS',()=>{closeInterior();openPhone('jobs')});
      if(b.type==='salon')addInteriorAction('Fresh look','A good haircut helps you lose a tail.','$120',()=>{if(cash>=120){cash-=120;heat=Math.max(0,heat-18);notify('Fresh cut. Heat reduced.');updateHUD();renderInteriorActions()}else notify('Not enough cash.')});
    }else if(b.type==='garage'){
      addInteriorAction('Street tires','Move faster in your car.','$600',()=>buyUpgrade('tires',600));
      addInteriorAction('Clean plates','Make it harder to spot your ride.','$900',()=>buyUpgrade('plates',900));
      addInteriorAction('Mechanic shift','Help out at the shop for a quick payday.','WORK',()=>{cash+=240;notify('Shift complete · +$240');updateHUD()});
    }else if(b.type==='safehouse'){
      addInteriorAction('Lay low','Wait out the heat somewhere quiet.','REST',()=>{heat=Math.max(0,heat-40);wantedTimer=0;notify('You kept a low profile. Heat dropped.');updateHUD()});
      addInteriorAction('Make it home','Buy the safehouse and earn passive income.','$1,800',()=>buyBusiness(b,1800),b.owned||cash<1800);
    }else if(b.type==='business'){
      addInteriorAction('Buy this business','A storefront is a steady source of income.','$2,500',()=>buyBusiness(b,2500),b.owned||cash<2500);
      addInteriorAction('Management shift','Clock in and earn a clean paycheck.','WORK',()=>{cash+=260;notify('Shift complete · +$260');updateHUD()});
    }else if(b.type==='prison'){
      addInteriorAction('Serve your time','Wait out your sentence and clear your record.','WAIT',()=>{heat=0;jailedUntil=0;player.x=1900;player.y=990;closeInterior();notify('Sentence served. You are free.');updateHUD()});
      addInteriorAction('Prison work detail','Earn a small amount while you wait.','WORK',()=>{cash+=80;notify('Work detail · +$80');updateHUD()});
    }else if(b.type==='office'||b.type==='hotel'||b.type==='warehouse'){
      addInteriorAction('Local shift','Put in an honest day for honest money.','WORK',()=>{cash+=220;notify('Shift complete · +$220');updateHUD()});
      addInteriorAction('Check city jobs','See what the neighborhood needs.','OPEN JOBS',()=>{closeInterior();openPhone('jobs')});
    }else{
      addInteriorAction('Neighborhood work','Earn clean cash and meet the locals.','WORK',()=>{cash+=200;notify('Shift complete · +$200');updateHUD()});
      addInteriorAction('Buy this business','Make this neighborhood spot your own.','$2,000',()=>buyBusiness(b,2000),b.owned||cash<2000);
    }
  }
  function closeInterior(){currentInterior=null;paused=false;$('#interiorOverlay').classList.add('hidden');updateNearby()}
  function runHeist(){if(!currentInterior)return;if(heat>=90){notify('Too much attention. Lay low first.');return}cash+=1250;heat=Math.min(100,heat+55);wantedTimer=55;notify('Vault score secured · +$1,250 · GET OUT!');closeInterior();updateHUD()}
  function robStore(){if(heat>=95){notify('It is too hot. Get out of town.');return}cash+=260+Math.floor(Math.random()*170);heat=Math.min(100,heat+27);wantedTimer=38;notify('You grabbed the till. The sirens are coming.');closeInterior();updateHUD()}
  function buyBusiness(b,cost){if(b.owned){notify('You already own this spot.');return}if(cash<cost){notify('Not enough cash.');return}cash-=cost;b.owned=true;ownedBusinesses++;notify(`${b.name} is yours. Income incoming.`);updateHUD();renderInteriorActions()}
  function buyUpgrade(id,cost){const key=id==='tires'?'shoes':id;if(upgrades[key]){notify('Already installed.');return}if(cash<cost){notify('Not enough cash.');return}cash-=cost;upgrades[key]=true;notify(key==='plates'?'Clean plates installed.':'Street tires installed.');updateHUD();renderInteriorActions()}
  const jobList=[
    {title:'Noodle run',desc:'A late dinner needs to get across downtown.',pay:420,type:'restaurant',icon:'↗'},
    {title:'Parts delivery',desc:'A mechanic needs a box from Jaybird Garage.',pay:550,type:'garage',icon:'⚙'},
    {title:'Neighborhood pickup',desc:'A regular needs a quick hand near the shops.',pay:350,type:'market',icon:'⌖'}
  ];
  function openPhone(page='home'){if(currentInterior)closeInterior();paused=true;phonePage=page;$('#phoneOverlay').classList.remove('hidden');renderPhone()}
  function closePhone(){paused=false;$('#phoneOverlay').classList.add('hidden')}
  function renderPhone(){
    const el=$('#phoneContent');$('#phonePageTitle').textContent={home:'CITY PHONE',map:'CITY MAP',market:'CITY MARKET',jobs:'SIDE HUSTLES'}[phonePage]||'CITY PHONE';
    document.querySelectorAll('.phone-nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===phonePage));el.innerHTML='';
    if(phonePage==='home'){
      const hour=formatTime();el.innerHTML=`<div class="phone-card"><div class="phone-card-head"><h3>JAY MERCER</h3><b>${money(cash)}</b></div><p>Downtown local. The city is wide open — make the next move count.</p></div><div class="phone-card"><div class="phone-card-head"><h3>LIVE STATUS</h3><b>${heat?Math.ceil(heat/20)+'★':'CLEAR'}</b></div><div class="phone-stat"><span>LOCAL TIME</span><b>${hour}</b></div><div class="phone-stat"><span>BUSINESSES</span><b>${ownedBusinesses}</b></div><div class="phone-stat"><span>JOBS FINISHED</span><b>${missionDone}</b></div></div><div class="phone-card"><h3>Neighborhood tip</h3><p>Doors with a glowing marker can be entered. Try a shift at the bank or take a delivery for quick, clean cash.</p></div>`;
    }else if(phonePage==='map'){
      el.innerHTML='<div class="phone-card"><h3>THE COUNTY, AT A GLANCE</h3><p>Use the live map in the corner to find your position. Landmarks are open to explore.</p><div class="phone-stat"><span>BUSINESSES</span><b>'+ownedBusinesses+'</b></div><div class="phone-stat"><span>YOUR DISTRICT</span><b>DOWNTOWN</b></div></div>';
      const list=buildings.filter(b=>['bank','prison','safehouse','business'].includes(b.type)).map(b=>`<div class="phone-card"><div class="phone-card-head"><h3>${b.name}</h3><b>${b.type.toUpperCase()}</b></div><p>District ${String(Math.floor(b.x/700)+1).padStart(2,'0')} · ${Math.round(dist(player,b)/10)*10}m away</p><button data-location="${b.id}">SET WAYPOINT</button></div>`).join('');el.insertAdjacentHTML('beforeend',list);
      el.querySelectorAll('[data-location]').forEach(btn=>btn.onclick=()=>{const b=buildings[+btn.dataset.location];mission={title:'Explore '+b.name,status:'active',target:b,pay:0,explore:true};closePhone();notify('Waypoint set: '+b.name);updateHUD()});
    }else if(phonePage==='market'){
      const items=[['phone','Map phone','A better map and route details.','$450',450],['shoes','Runner shoes','Move faster on foot.','$700',700],['plates','Clean plates','Cool your heat more quickly.','$900',900]];
      el.innerHTML=items.map(([id,title,desc,price,cost])=>`<div class="phone-card"><div class="phone-card-head"><h3>${title}</h3><b>${price}</b></div><p>${desc}</p><button data-upgrade="${id}" ${upgrades[id]?'disabled':''}>${upgrades[id]?'OWNED':'BUY ITEM'}</button></div>`).join('');el.querySelectorAll('[data-upgrade]').forEach(btn=>btn.onclick=()=>{const id=btn.dataset.upgrade,cost=id==='phone'?450:id==='shoes'?700:900;if(upgrades[id])return;if(cash<cost){notify('Not enough cash.');return}cash-=cost;upgrades[id]=true;notify('Upgrade purchased.');updateHUD();renderPhone()});
    }else if(phonePage==='jobs'){
      if(mission&&mission.status==='active'){el.innerHTML=`<div class="phone-card"><div class="phone-card-head"><h3>ACTIVE JOB</h3><b>${money(mission.pay)}</b></div><p>${mission.title} · Head to ${mission.target.name} and finish the drop.</p><button id="cancelJob">CANCEL JOB</button></div>`;$('#cancelJob').onclick=()=>{mission=null;renderPhone();updateHUD()};}
      else{el.innerHTML=jobList.map((j,i)=>`<div class="phone-card"><div class="job-row"><div class="job-icon">${j.icon}</div><div><strong>${j.title}</strong><small>${j.desc}</small></div><span class="pay">${money(j.pay)}</span></div><button data-job="${i}">ACCEPT JOB</button></div>`).join('');el.querySelectorAll('[data-job]').forEach(btn=>btn.onclick=()=>startJob(+btn.dataset.job));}
    }
  }
  function startJob(i){const j=jobList[i],targets=buildings.filter(b=>b.type===j.type),target=targets[Math.floor(Math.random()*targets.length)];mission={title:j.title,status:'active',target,pay:j.pay};closePhone();notify(`Job accepted · deliver to ${target.name}`);updateHUD()}
  function interact(){if(currentInterior){closeInterior();return}if(nearby?.kind==='building'){enterInterior(nearby.item);return}if(nearby?.kind==='mission'){if(mission.explore){notify('Waypoint reached. Keep exploring.');mission=null}else{cash+=mission.pay;missionDone++;notify(`Delivery complete · +${money(mission.pay)}`);mission=null}updateHUD();return}}
  function toggleCar(){if(currentInterior||$('#phoneOverlay').classList.contains('hidden')===false)return;if(player.inCar){player.inCar=false;player.x+=Math.cos(player.angle+Math.PI/2)*22;player.y+=Math.sin(player.angle+Math.PI/2)*22;playerCar=null;notify('Back on foot.');return}const car=cars.find(c=>!c.stolen&&dist(player,c)<42);if(car){car.stolen=true;player.inCar=true;playerCar=car;player.angle=car.angle||0;heat=Math.min(100,heat+9);wantedTimer=Math.max(wantedTimer,20);notify('You took the wheel. Keep it moving.');updateHUD()}else if(nearby?.kind==='car'){const car=nearby.item;car.stolen=true;player.inCar=true;playerCar=car;player.angle=car.angle||0;heat=Math.min(100,heat+9);wantedTimer=20;notify('You took the wheel. Keep it moving.');updateHUD()}else notify('No vehicle close enough.')}
  function showPrison(){heat=0;cops=[];cash=Math.max(0,cash-250);player.inCar=false;playerCar=null;player.x=1970;player.y=1000;const b=buildings.find(x=>x.type==='prison');currentInterior=b;paused=true;$('#interiorType').textContent='COUNTY LOCKUP · BOOKED';$('#interiorTitle').textContent='NIGHT IN THE COUNTY';$('#interiorDesc').textContent='The officers caught up. Pay the fine, serve your time, and get back out there.';$('#interiorOverlay').classList.remove('hidden');$('#interiorContent').innerHTML='';addInteriorAction('Serve your time','Your sentence is short. Your next chapter is yours.','WAIT',()=>{currentInterior=null;paused=false;$('#interiorOverlay').classList.add('hidden');player.x=1970;player.y=1000;notify('Released from County Lockup. Keep your head down.');updateHUD()});addInteriorAction('Bail out','Pay $500 to walk free right now.','$500',()=>{if(cash<500){notify('Not enough cash for bail.');return}cash-=500;currentInterior=null;paused=false;$('#interiorOverlay').classList.add('hidden');player.x=1970;player.y=1000;notify('Bail posted. You are free.');updateHUD()},cash<500);updateHUD()}
  function setupInput(){
    addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(['w','a','s','d',' ','tab','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();keys.add(k);if(e.repeat)return;if(k==='tab'){if($('#phoneOverlay').classList.contains('hidden'))openPhone();else closePhone()}if(k==='e'){if(!$('#phoneOverlay').classList.contains('hidden'))return;interact()}if(k==='f')toggleCar();if(k==='escape'){if(!$('#phoneOverlay').classList.contains('hidden'))closePhone();else if(currentInterior)closeInterior()}});
    addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));$('#phoneButton').onclick=()=>$('#phoneOverlay').classList.contains('hidden')?openPhone():closePhone();$('#closePhone').onclick=closePhone;$('#exitInterior').onclick=closeInterior;$('#startButton').onclick=()=>{gameStarted=true;$('#introCard').classList.add('dismiss');$('#introCard').setAttribute('aria-hidden','true');$('#introCard').hidden=true;notify('Welcome to Neon County. It is all yours.')};$('#objectiveButton').onclick=()=>openPhone('map');$('#soundButton').onclick=()=>{soundOn=!soundOn;$('#soundButton').innerHTML=`♫ <span>SOUND ${soundOn?'ON':'OFF'}</span>`};
    document.querySelectorAll('.phone-nav button').forEach(b=>b.onclick=()=>{phonePage=b.dataset.page;renderPhone()});
    document.querySelectorAll('[data-control]').forEach(b=>{const key={up:'w',down:'s',left:'a',right:'d'}[b.dataset.control];b.onpointerdown=e=>{e.preventDefault();keys.add(key)};b.onpointerup=b.onpointerleave=()=>keys.delete(key)});
    $('#mobileInteract').onclick=interact;
    document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear()});
  }
  function blocked(x,y){
    if(x<18||y<18||x>world.w-18||y>world.h-18)return true;
    for(const b of buildings){if(x>b.x-10&&x<b.x+b.w+10&&y>b.y-10&&y<b.y+b.h+4){const door=Math.abs(x-b.doorX)<21&&y>b.y+b.h-12; if(!door)return true}}
    return false;
  }
  function tick(dt){
    const now=performance.now();if(toastTimer>0){toastTimer-=dt*1000;if(toastTimer<=0)$('#toast').classList.remove('show')}
    if(!paused&&gameStarted){
      clockMinutes+=dt*.8;
      let dx=0,dy=0;if(keys.has('w')||keys.has('arrowup'))dy--;if(keys.has('s')||keys.has('arrowdown'))dy++;if(keys.has('a')||keys.has('arrowleft'))dx--;if(keys.has('d')||keys.has('arrowright'))dx++;
      if(dx||dy){const len=Math.hypot(dx,dy);dx/=len;dy/=len;const speed=player.inCar?260:upgrades.shoes?192:150;player.angle=Math.atan2(dy,dx);const nx=player.x+dx*speed*dt,ny=player.y+dy*speed*dt;if(!blocked(nx,player.y))player.x=nx;if(!blocked(player.x,ny))player.y=ny;if(player.inCar&&playerCar){playerCar.x=player.x;playerCar.y=player.y;playerCar.angle=player.angle}}
      people.forEach((p,i)=>{p.phase+=dt*p.speed;const nx=p.x+Math.cos(p.phase)*8*dt,ny=p.y+Math.sin(p.phase)*8*dt;if(!blocked(nx,ny)){p.x=nx;p.y=ny}});
      if(heat>0){wantedTimer=Math.max(0,wantedTimer-dt);if(wantedTimer===0)heat=Math.max(0,heat-dt*(upgrades.plates?.28:.19));const count=heat>0?Math.min(3,Math.ceil(heat/34)):0;while(cops.length<count){const a=Math.random()*Math.PI*2;cops.push({x:clamp(player.x+Math.cos(a)*300,20,world.w-20),y:clamp(player.y+Math.sin(a)*250,20,world.h-20),angle:0})}while(cops.length>count)cops.pop();for(const c of cops){const angle=Math.atan2(player.y-c.y,player.x-c.x);c.angle=angle;const speed=player.inCar?162:177;c.x+=Math.cos(angle)*speed*dt;c.y+=Math.sin(angle)*speed*dt;if(!player.inCar&&Math.hypot(player.x-c.x,player.y-c.y)<24){showPrison();break}if(player.inCar&&Math.hypot(player.x-c.x,player.y-c.y)<25){heat=Math.min(100,heat+9);c.x-=Math.cos(angle)*40;c.y-=Math.sin(angle)*40;notify('Police are on your bumper!')}}}
      if(++lastSecond>30){lastSecond=0;ownedBusinesses&&((cash+=ownedBusinesses*45),notify(`Business income · +${money(ownedBusinesses*45)}`));}
      if(currentInterior?.type==='safehouse'&&heat>0)heat=Math.max(0,heat-dt*.45);
    }
    if(actionCooldown>0)actionCooldown-=dt;
    updateNearby();updateHUD();$('#clock').textContent=formatTime();
  }
  function loop(now){const dt=Math.min(.04,(now-lastTick)/1000||0);lastTick=now;tick(dt);render();requestAnimationFrame(loop)}
  setupInput();updateHUD();requestAnimationFrame(loop);
})();

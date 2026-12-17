const {chromium}=require('playwright'),fs=require('fs'),cp=require('child_process');
const fam=process.argv[2];
(async()=>{const b=await chromium.launch();const p=await b.newPage();p.on('pageerror',e=>console.log('PE',e.message));
await p.goto('http://localhost:5199/test.html');await p.waitForFunction(()=>window.T);
const put=(k,buf)=>p.evaluate(([k,s])=>T.store.set(k,Uint8Array.from(atob(s),c=>c.charCodeAt(0))),[k,Buffer.from(buf).toString('base64')]);
const formats=await p.evaluate(()=>T.formats);
const srcs=formats.filter(f=>f.family===fam&&f.read);
fs.mkdirSync('/tmp/s',{recursive:true});
const gen={}; 
if(fam==='image'){const u=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=48;const x=c.getContext('2d');x.fillStyle='#36c';x.fillRect(0,0,64,48);x.fillStyle='#fc0';x.fillRect(8,8,30,20);return c.toDataURL().split(',')[1]});await put('seed',Buffer.from(u,'base64'));
 await put('s_png',Buffer.from(u,'base64'));await put('s_svg','<svg xmlns="http://www.w3.org/2000/svg" width="64" height="48"><rect width="40" height="30" fill="red"/></svg>');}
if(fam==='video'||fam==='audio'){ for(const f of srcs){const id=f.id,o=`/tmp/s/${fam}.${id}`;
  const a='-f lavfi -i sine=frequency=440:duration=1 ', v='-f lavfi -i testsrc=size=176x144:rate=25:duration=1 ';
  const extra={'3gp':'-c:v libx264 -c:a aac','3g2':'-c:v libx264 -c:a aac',mxf:'-c:v mpeg2video -c:a pcm_s16le -ar 48000',swf:'-c:v flv1 -c:a libmp3lame -ar 44100',amr:'-ar 8000 -ac 1',gsm:'-ar 8000 -ac 1',dts:'-strict -2 -ac 2 -ar 48000',y4m:'-pix_fmt yuv420p',dv:'-s 720x576 -r 25 -pix_fmt yuv420p -ar 48000',rm:'-ar 44100',spx:'-ar 16000',opus:'-ar 48000',alac:'-c:a alac -f ipod',m4r:'-f ipod',divx:'-f avi',wmv:'-f asf',vob:'-f vob',mts:'-f mpegts',m2ts:'-f mpegts',ircam:'-f ircam',aif:'-f aiff'}[id]||'';
  try{cp.execSync(`ffmpeg -v error -y ${fam==='video'?v:''}${a}${extra} ${o}`,{stdio:'pipe'});await put('s_'+id,fs.readFileSync(o))}catch(e){}}}
if(fam==='document'){await put('seed','# Title\n\nSome **bold** text with a [link](https://example.com).\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n');await put('s_md',Buffer.from('# Title\n\nSome **bold** text.\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n'));
 const hand={htm:'<h1>T</h1><p>x</p>',bib:'@book{a,title={T},author={B},year={2020}}',ris:'TY  - BOOK\nTI  - T\nAU  - B\nER  - \n',csljson:'[{"id":"a","type":"book","title":"T"}]',creole:'= T =\ntext',tikiwiki:'! T\ntext',twiki:'---+ T\ntext',vimwiki:'= T =\ntext',mdoc:'.Dd May 1, 2020\n.Dt A 1\n.Os\n.Sh NAME\n.Nm a\n.Nd b\n',endnotexml:'<xml><records><record><titles><title>T</title></titles></record></records></xml>',bits:'<book><book-body><book-part><body><p>x</p></body></book-part></book-body></book>',markdown:'# T\n\ntext',wiki:'= T =\ntext'};
 for(const[k,v] of Object.entries(hand))await put('s_'+k,v);}
if(fam==='document'){cp.execSync(`python3 -c "import openpyxl as o;w=o.Workbook();w.active.append(['a','b']);w.active.append([1,2]);w.save('/tmp/s/x.xlsx')"`);await put('s_xlsx',fs.readFileSync('/tmp/s/x.xlsx'))}
if(fam==='data'){await put('seed','[{"a":1,"b":"x y"},{"a":2,"b":"q,\'z"}]');await put('s_json','[{"a":1,"b":"x y"},{"a":2,"b":"q,z"}]');}
if(fam==='subtitle'){await put('s_srt','1\n00:00:01,000 --> 00:00:02,500\nHello there\n\n2\n00:00:03,000 --> 00:00:04,000\nSecond line\n');}
if(fam==='archive'){await put('s_zip',cp.execSync('cd /tmp/s && echo hi > a.txt && rm -f z.zip && zip -q z.zip a.txt && cat z.zip'));}
// make remaining samples with the app's own converters
if(fam==='document'&&false){}
const seedId={image:'png',video:'mp4',audio:'wav',document:'md',data:'json',subtitle:'srt',archive:'zip'}[fam];
for(const f of srcs){ if(await p.evaluate(k=>T.store.has(k),'s_'+f.id))continue;
  if(['video','audio'].includes(fam))continue;
  if(!f.write){const copy={jpe:'jpg',cbz:'zip',jar:'zip',apk:'zip',ipa:'zip',xpi:'zip',whl:'zip',vsix:'zip',nupkg:'zip',kmz:'zip',war:'zip',latex:'tex'}[f.id];if(copy)await p.evaluate(([a,t])=>T.store.has('s_'+a)&&T.store.set('s_'+t,T.store.get('s_'+a)),[copy,f.id]);continue}
  const from=seedId; await p.evaluate(([a,t])=>T.run(a,t,'s_'+a,'s_'+t),[from,f.id]); }
const res=fs.existsSync(`/tmp/r_${fam}.json`)?JSON.parse(fs.readFileSync(`/tmp/r_${fam}.json`)):{ok:[],bad:{},untested:[]};res.untested=[];const seen=new Set([...res.ok,...Object.keys(res.bad)]);
for(const f of srcs){ if(!await p.evaluate(k=>T.store.has(k),'s_'+f.id)){res.untested.push(f.id);continue}
  const ts=await p.evaluate(id=>T.candidates(T.sourceFor('a.'+id)).map(t=>t.id),f.id);
  for(const t of ts){if(seen.has(`${f.id}>${t}`))continue;fs.writeFileSync('/tmp/cur_'+fam,`${f.id}>${t}`);const r=await p.evaluate(([a,t])=>T.run(a,t,'s_'+a),[f.id,t]); if(r.error)res.bad[`${f.id}>${t}`]=r.error;else res.ok.push(`${f.id}>${t}`)}
  fs.writeFileSync(`/tmp/r_${fam}.json`,JSON.stringify(res)); }
fs.writeFileSync(`/tmp/r_${fam}.json`,JSON.stringify(res));
console.log(fam,'ok',res.ok.length,'bad',Object.keys(res.bad).length,'untested',res.untested.join(' '));await b.close()})();

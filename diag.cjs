const fs=require('fs'),path=require('path'),os=require('os');const {app,ipcMain,BrowserWindow}=require('electron');const t0=Date.now(),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(1),...a);
const desk=path.join(process.cwd(),'desktop');app.setPath('userData',path.join(os.tmpdir(),'diag'+Date.now()));process.argv.splice(1,process.argv.length,desk);
const h=ipcMain.handle.bind(ipcMain);ipcMain.handle=(c,f)=>h(c,async(...a)=>{log('>',c);try{return await f(...a);}finally{log('<',c);}});
const dir=process.env.PAKER_WZNOWIENIE,id=path.basename(process.execPath).replace(/\.exe$/i,'');
const ex=app.exit.bind(app);app.exit=(c)=>{log('exit',c);ex(c);};
require(path.join(desk,'main.js'));
app.whenReady().then(async()=>{for(;;){await new Promise(r=>setTimeout(r,8000));log(await BrowserWindow.getAllWindows()[0].webContents.executeJavaScript('document.body.innerText.slice(0,300)').catch(String));const f=path.join(dir,id+'-'+Date.now()+'.zamknij');fs.writeFileSync(f,'');log('prośba');while(fs.existsSync(f))await new Promise(r=>setTimeout(r,100));log('prośba skasowana');if(Date.now()-t0>150000){log('koniec');ex(3);}}});

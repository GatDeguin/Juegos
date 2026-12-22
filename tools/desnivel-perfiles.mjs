import fs from 'node:fs'
import assert from 'node:assert/strict'

const change=(file,text)=>{
  const temp=file+'.'+process.pid+'.tmp'
  fs.writeFileSync(temp,text,{flag:'wx'})
  fs.renameSync(temp,file)
}

// Publicar los perfiles sólo después del análisis fuera de línea. Los
// cambios de otra sesión nunca se restauran por encima del contenido actual.
export function applyProfiles(files,check,rebuild){
  const touched=[]
  try{
    for(const {path,original} of files)assert.equal(fs.readFileSync(path,'utf8'),original,'Cambió '+path)
    for(const file of files){
      if(file.original===file.next)continue
      change(file.path,file.next)
      touched.push(file)
    }
    check()
    for(const {path,next} of files)assert.equal(fs.readFileSync(path,'utf8'),next,'Cambió '+path)
  }catch(error){
    for(const file of touched.reverse()){
      if(fs.readFileSync(file.path,'utf8')===file.next)change(file.path,file.original)
    }
    if(touched.length)rebuild()
    throw error
  }
}

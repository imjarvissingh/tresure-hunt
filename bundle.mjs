import {readFileSync as read,writeFileSync} from 'node:fs'
const tiles={}
for(const x of [11969,11970])for(const y of [7000,7001,7002]){
 tiles[x+'-'+y]='data:application/octet-stream;base64,'+read('dist/14/'+x+'/'+y+'.pbf').toString('base64')
}
const html=read('dist/index.html','utf8').replace(/<script .*?src="(.*?)"><\/script>/,(_,src)=>
 '<script>window.tiles='+JSON.stringify(tiles)+'</script><script type="module">'+read('dist'+src,'utf8').replaceAll('</script','<\\/script')+'</script>')
 .replace(/<link rel="stylesheet".*?href="(.*?)">/,(_,src)=>'<style>'+read('dist'+src,'utf8')+'</style>')
const notice='<!-- Microsoft Global ML Building Footprints\n'+read('CDLA-Permissive-2.0.txt','utf8')+'\n-->\n'
writeFileSync('dist/Kashi.html',html+notice)
writeFileSync('dist/index.html',read('dist/index.html','utf8')+notice)

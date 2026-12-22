from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 p=b.new_page(viewport={'width':820,'height':590})
 p.on('pageerror',lambda e:print(e,flush=True))
 p.route('**/MapServer/**',lambda r:r.abort())
 p.goto('http://localhost:5173/dist/Kashi.html')
 p.wait_for_timeout(1700)
 print(p.locator('#note').inner_text(),flush=True)
 for i in [3,1,6,7,8]:
  p.click('#action')
  p.locator('.pin').nth(i).click(timeout=3000)
  p.wait_for_selector('#world')
  p.keyboard.down('ShiftLeft')
  p.keyboard.down('w')
  for k in range(15):
   p.wait_for_timeout(400)
   print(p.inner_text('#collect'),flush=True)
   if p.is_enabled('#collect'):break
  p.keyboard.up('w')
  p.click('#collect')
  print(p.inner_text('h1'),flush=True)
  if i==3:
   p.set_viewport_size({'width':390,'height':844})
   p.reload()
   assert p.inner_text("h1")=="The poet’s steps"
 assert p.inner_text('h1')=='The golden lotus'
 p.click('#action')
 assert p.inner_text('h1')=='The mountain shrine'

"""Browser regression using synthetic API fixtures; install playwright to run.
Run against a production frontend on loopback (default port 3201).
"""
import os,json,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT=Path(os.environ.get('PORTAL_TEST_ARTIFACTS',tempfile.gettempdir()))
companies=[('000157','中联重科','工程机械'),('000425','徐工机械','工程机械'),('000528','柳工','工程机械'),('000100','TCL科技','电子制造'),('000725','京东方A','电子制造'),('002055','得润电子','消费电子')]
items=[dict(company_code=c,company_name=n,industry=i,period=y,chunk_count=108,documents=[dict(document_id=c+y,document_sha256='a'*64,pages=[1,2],chunk_count=108,total_pages=200,coverage_kind='selected_pages',source_statuses=[])]) for c,n,i in companies for y in ['2024FY','2025FY']]
model='BAAI/bge-small-zh-v1.5@7999e1d3359715c523056ef9478215996d62a620'
def api(route):
 path=route.request.url.split('3201')[-1]
 if path.startswith('/api/v1/auth/session'):
  body={'user':{'id':'preview','username':'preview','nickname':'研究员','role':'viewer','enabled':True,'must_change_password':False,'avatar':None},'csrf_token':'preview'}
 elif path.startswith('/api/v1/evidence/scopes'):body={'items':items,'total':len(items),'model':model}
 elif path.startswith('/api/v1/companies/') and '/metrics' not in path and '/financial-analysis' not in path:
  c=path.split('/')[4];body={'id':c,'name':next((n for code,n,i in companies if code==c),'预览公司'),'industry':'工程机械','data_mode':'real_pdf_candidates'}
 else:body={'items':[],'total':0}
 route.fulfill(status=200,content_type='application/json',body=json.dumps(body))

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('PORTAL_TEST_BROWSER'))
 context=browser.new_context(viewport={'width':1600,'height':940});context.route('**/api/v1/**',api)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:3201/companies',wait_until='networkidle')
 button=page.get_by_role('button',name='搜索公司',exact=True)
 button.hover(force=True)
 cursor=button.evaluate('(e)=>getComputedStyle(e).cursor')
 assert cursor!='wait',f'Empty search incorrectly shows loading cursor: {cursor}'
 toggle=page.get_by_role('button',name='收起侧边栏',exact=True)
 toggle.click();page.wait_for_timeout(250)
 assert page.locator('.portal-sidebar').bounding_box()['width']==72
 assert not page.locator('dialog[open]').count()
 page.reload(wait_until='networkidle')
 page.get_by_role('button',name='展开侧边栏',exact=True).click();page.wait_for_timeout(250)
 assert page.locator('.portal-sidebar').bounding_box()['width']==206
 search=page.get_by_role('searchbox',name='搜索已索引公司名称或代码')
 search.hover();search.fill('徐工')
 page.locator('.portal-search-results a').hover()
 assert not errors,errors
 page.locator('.portal-search-results a').click();page.wait_for_url('**/companies/000425')
 page.get_by_role('button',name='收起侧边栏',exact=True).click()
 for width in [2372,1600,1300,1024,768,760,390,320]:
  page.set_viewport_size({'width':width,'height':940});page.wait_for_timeout(250)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  if width>760:assert page.locator('.portal-main').bounding_box()['x']>=page.locator('.portal-sidebar').bounding_box()['width']-1
 page.set_viewport_size({'width':390,'height':844})
 page.get_by_role('button',name='打开导航',exact=True).click()
 assert page.locator('dialog[open]').is_visible()
 page.get_by_role('button',name='关闭导航',exact=True).click()
 search.fill('不存在');search.press('Enter');page.wait_for_url('**/companies?q=*')
 assert not errors,errors
 page.set_viewport_size({'width':1600,'height':940})
 page.wait_for_timeout(250)
 page.screenshot(path=str(OUT/'sidebar-search-v12.png'),full_page=True)
 browser.close()
print('PASS sidebar toggle, persistence, hover cursor, search suggestions, eight viewport widths, mobile drawer, search navigation; API fixtures')

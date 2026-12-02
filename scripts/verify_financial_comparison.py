"""Financial overview regression; real-source snapshot charts + synthetic alert fixtures.
Run production frontend at127.0.0.1:3201. No live writes or account bypass.
"""
import json,os,tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
OUT=Path(os.environ.get('PORTAL_TEST_ARTIFACTS',tempfile.gettempdir()));OUT.mkdir(parents=True,exist_ok=True)
DATA=json.loads(Path(os.environ['COMPARISON_TEST_FIXTURE']).read_text(encoding='utf-8'))
ALERTS=[dict(id=f'check-{i}',company_id='000100',company_name='TCL科技',title=f'来源核对事项 {i+1}',severity='medium',status='pending',period='2025FY',evidence=[],metrics=[],agent_steps=[]) for i in range(25)]
state={'mode':'ok'}
def api(route):
 path=urlparse(route.request.url).path;status=200
 if path=='/api/v1/auth/session':body={'user':{'id':'preview','username':'preview','nickname':'研究员','role':'viewer','enabled':True,'must_change_password':False,'avatar':None},'csrf_token':'fixture'}
 elif path=='/api/v1/financial-comparison':
  if state['mode']=='error':status=503;body={'detail':'unavailable'}
  elif state['mode']=='empty':body={**DATA,'items':[],'excluded':[]}
  else:body=DATA
 elif path=='/api/v1/alerts':body={'items':ALERTS}
 elif path=='/api/v1/companies':body={'items':[{'id':r['company_id'],'name':r['name'],'data_mode':'real_corpus'} for r in DATA['items']]}
 else:body={'items':[],'total':0}
 route.fulfill(status=status,content_type='application/json',body=json.dumps(body))

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('PORTAL_TEST_BROWSER'))
 context=browser.new_context(viewport={'width':1600,'height':1050});context.route('**/api/v1/**',api)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:3201/workbench',wait_until='networkidle')
 panel=page.get_by_role('region',name='跨公司财务对比',exact=True)
 expect(panel).to_contain_text('29 家纳入 / 2 家待核验')
 expect(page.locator('.real-report-library')).to_have_count(0)
 expect(panel.locator('tbody tr')).to_have_count(12)
 expect(page.locator('.alert-row')).to_have_count(12)
 page.get_by_label('告警下一页',exact=True).click();expect(page.locator('.alert-row')).to_have_count(12)
 page.get_by_label('告警下一页',exact=True).click();expect(page.locator('.alert-row')).to_have_count(1)
 page.get_by_label('搜索公司或告警',exact=True).fill('来源核对事项 1');expect(page.locator('.alert-row')).to_have_count(11)
 page.get_by_label('搜索公司或告警',exact=True).fill('');expect(page.locator('.alert-row')).to_have_count(12)
 panel.get_by_label('公司下一页',exact=True).click();expect(panel.locator('tbody tr')).to_have_count(12)
 panel.get_by_label('公司下一页',exact=True).click();expect(panel.locator('tbody tr')).to_have_count(7)
 panel.get_by_label('筛选对比公司',exact=True).fill('不存在');expect(panel).to_contain_text('没有匹配的公司')
 panel.get_by_label('筛选对比公司',exact=True).fill('000425');expect(panel.locator('tbody tr')).to_have_count(1);expect(panel.locator('tbody')).to_contain_text('待核验');expect(panel.locator('.fc-pair-bars')).to_have_count(0)
 panel.get_by_label('图表对比公司',exact=True).select_option('000425');expect(panel.locator('.fc-charts')).to_contain_text('待核验')
 panel.get_by_label('筛选对比公司',exact=True).fill('');panel.get_by_label('图表对比公司',exact=True).select_option('000100')
 expect(panel.locator('.fc-chart').first).to_contain_text('TCL科技')
 panel.locator('.fc-sources summary').click();expect(panel.locator('.fc-sources article')).to_have_count(6)
 expect(panel.locator('.fc-sources a').first).to_have_attribute('href',__import__('re').compile('https://.*#page=\\d+'))
 panel.locator('.fc-sources summary').click()
 panel.get_by_role('button',name='查看京东方A财务对比',exact=True).click();expect(panel.get_by_label('图表对比公司',exact=True)).to_have_value('000725')
 panel.get_by_label('图表对比公司',exact=True).select_option('000100')
 # Layout check uses SVG coordinate boxes (the same transform applies to label and dot).
 collisions=panel.locator('.fc-scatter svg').evaluate('''svg=>{
 const points=[...svg.querySelectorAll('circle')]; const boxes=[...svg.querySelectorAll('.fc-scatter-label rect')];
 return boxes.flatMap((b,i)=>{const r=b.getBBox();return points.filter(p=>{const x=p.cx.baseVal.value,y=p.cy.baseVal.value,rad=p.r.baseVal.value;return x+rad>=r.x&&x-rad<=r.x+r.width&&y+rad>=r.y&&y-rad<=r.y+r.height}).map(p=>[i,p.dataset.company])})
 }''')
 assert not collisions,collisions
 assert panel.locator('.fc-scatter-label').count()==5
 for width in [2372,1600,1300,1024,768,760,390,320]:
  page.set_viewport_size({'width':width,'height':1050})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  assert panel.evaluate('e=>e.getBoundingClientRect().left>=0'),width
  if width in (1600,390):
   panel.screenshot(path=str(OUT/f'financial-comparison-v14-{width}.png'),animations='disabled')
 page.set_viewport_size({'width':1600,'height':1050});page.get_by_label('外观主题').select_option('dark')
 panel.screenshot(path=str(OUT/'financial-comparison-v14-dark.png'),animations='disabled')
 page.get_by_label('外观主题').select_option('light')
 page.get_by_label('收起侧边栏',exact=True).click();page.wait_for_timeout(250)
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 state['mode']='error';page.reload(wait_until='networkidle');expect(page.locator('.financial-comparison')).to_contain_text('财务对比暂不可用')
 state['mode']='ok';page.get_by_role('button',name='重新加载',exact=True).click();expect(page.locator('.fc-coverage')).to_have_text('29 家纳入 / 2 家待核验')
 state['mode']='empty';page.reload(wait_until='networkidle');expect(page.locator('.financial-comparison')).to_contain_text('暂无可比较的完整数据')
 assert not errors,errors
 browser.close()
print('PASS comparison: 12/12/7 companies, 12/12/1 alerts, filter reset, quarantine, source links, scatter interaction and label clearance, eight widths, dark/collapsed shell,503/retry/empty; mocked APIs')

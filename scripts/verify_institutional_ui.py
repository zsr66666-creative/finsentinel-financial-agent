"""Browser acceptance of the production build with fixture-only API interception.
No production account or database is written. Use COMPARISON_TEST_FIXTURE explicitly.
"""
import copy,json,os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect

OUT=Path(os.environ['PORTAL_TEST_ARTIFACTS']);OUT.mkdir(parents=True,exist_ok=True)
DATA=json.loads(Path(os.environ['COMPARISON_TEST_FIXTURE']).read_text('utf-8'))
BASE=os.environ.get('PORTAL_TEST_BASE','http://127.0.0.1:3211')
SCOPES=[]
for code,name,years in [('000100','TCL科技',[2018,2019,2020,2022,2023,2024,2025]),('000425','徐工机械',[2024,2025]),('999999','独立测试公司',[2025])]+[(f'{i:06d}',f'目录测试公司{i}',[2024,2025]) for i in range(1000,1020)]:
 for y in years:SCOPES.append(dict(company_code=code,company_name=name,industry='机械制造' if code=='000425' else '电子制造',period=f'{y}FY',chunk_count=12,documents=[dict(document_id=f'{code}-{y}',document_sha256='a'*64,pages=[5,8],chunk_count=12,total_pages=200,coverage_kind='selected_pages',source_statuses=[])]))
state={'mode':'ok'}
def api(route):
 path=urlparse(route.request.url).path
 if path=='/api/v1/auth/session':body={'user':{'id':'fixture','username':'fixture','nickname':'研究员','role':'viewer','enabled':True,'must_change_password':False,'avatar':None},'csrf_token':'fixture'}
 elif path=='/api/v1/evidence/scopes':body={'items':SCOPES,'total':len(SCOPES),'model':'BAAI/bge-small-zh-v1.5@7999e1d3359715c523056ef9478215996d62a620'}
 elif path=='/api/v1/financial-comparison':
  body=copy.deepcopy(DATA)
  if state['mode']=='missing':body['items'][0]['series']['2024FY']['net_profit']['unit']='USD'
  if state['mode']=='pages':body['items'][0]['series']['2025FY']['operating_cash_flow']['page']=17
 elif path.startswith('/api/v1/companies/') and not path.endswith('/metrics'):
  code=path.split('/')[4];body={'id':code,'name':next((s['company_name'] for s in SCOPES if s['company_code']==code),'测试公司'),'industry':'电子制造','data_mode':'real_corpus'}
 else:body={'items':[],'total':0}
 route.fulfill(status=200,content_type='application/json',body=json.dumps(body))

checks={'page_errors':[],'layout':[],'flows':[]}
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('PORTAL_TEST_BROWSER'))
 context=browser.new_context(viewport={'width':1740,'height':1200});context.route('**/api/v1/**',api)
 page=context.new_page();page.on('pageerror',lambda e:checks['page_errors'].append(str(e)))
 page.goto(BASE+'/reports',wait_until='networkidle')
 rows=page.locator('.institutional-report-directory .enterprise-report-card')
 expect(rows).to_have_count(12)
 assert len(set(rows.evaluate_all('es=>es.map(e=>e.dataset.tone)')))==7
 assert page.locator('.institutional-report-title').first.evaluate('e=>Number(getComputedStyle(e).fontWeight)')>=600
 page.get_by_label('筛选报告年度').select_option('2024')
 assert all(t=='2024FY' for t in rows.locator('.report-period-tag').all_text_contents())
 page.get_by_label('筛选报告行业').select_option('机械制造');expect(rows).to_have_count(1)
 page.get_by_role('button',name='重置筛选').click();expect(rows).to_have_count(12)
 page.locator('.institutional-report-reader summary').click()
 expect(page.locator('.institutional-report-reader details')).to_have_attribute('open','')
 assert '000100' in page.locator('.institutional-report-reader .portal-text-link').get_attribute('href')
 page.screenshot(path=str(OUT/'reports-desktop.png'),full_page=True,animations='disabled')
 checks['flows'].append('Seven annual accents, full-catalog filtering, 12-row directory, keyboard-accessible coverage and bound reader PASS')
 page.goto(BASE+'/companies/000100',wait_until='networkidle')
 overview=page.get_by_role('region',name='公司财务概览')
 expect(overview.locator('.enterprise-kpis .profit strong')).to_contain_text('45.17')
 expect(overview.locator('.enterprise-kpis .cash strong')).to_contain_text('440.22')
 expect(overview.locator('.financial-trend-metric')).to_have_count(2)
 expect(page.get_by_role('heading',name='公司风险告警',exact=True)).to_have_count(0)
 page.get_by_role('button',name='核对归母净利润原文').click()
 expect(page.locator('.institutional-raw-amount')).to_contain_text('4,516,783,411')
 expect(page.locator('.institutional-detail-dialog a')).to_have_attribute('href',DATA['items'][0]['series']['2025FY']['net_profit']['source_url']+'#page=9')
 page.keyboard.press('Escape')
 page.get_by_role('button',name='相对变化',exact=True).click()
 expect(overview.locator('.trend-caption')).to_contain_text('为 100')
 expect(overview.locator('.financial-trend-metric.profit .trend-value').last).to_have_text('203.92')
 page.get_by_role('button',name='年度金额',exact=True).click()
 form=page.locator('form.financial-analysis-controls');expect(form).to_have_attribute('method','get');expect(form).to_have_attribute('action','/companies/000100#financial-analysis-results')
 page.screenshot(path=str(OUT/'company-desktop.png'),full_page=True,animations='disabled')
 page.get_by_label('外观主题').select_option('dark')
 assert page.locator('.portal-main').bounding_box()['x']==196
 assert page.locator('.portal-sidebar').bounding_box()['y']==106
 page.screenshot(path=str(OUT/'company-dark.png'),full_page=True,animations='disabled')
 page.get_by_label('外观主题').select_option('light')
 page.get_by_role('button',name='收起侧边栏').click();assert page.locator('.portal-main').bounding_box()['x']==72
 page.get_by_role('button',name='展开侧边栏').click()
 assert page.locator('.portal-global-search>button').evaluate('e=>getComputedStyle(e).cursor')=='default'
 checks['flows'].append('Company identity, exact source amounts, index/amount modes, unchanged native GET analysis, dark theme, collapse and normal search cursor PASS')
 state['mode']='missing';page.reload(wait_until='networkidle')
 expect(overview.locator('.financial-trend-metric.profit')).to_contain_text('未提供')
 assert overview.locator('.financial-trend-metric.profit .trend-line').count()==2
 state['mode']='pages';page.reload(wait_until='networkidle')
 expect(overview.locator('.enterprise-kpis .reports strong')).to_contain_text('2 处来源')
 page.get_by_role('button',name='核对经营现金流净额原文').click()
 expect(page.locator('.institutional-detail-dialog a')).to_have_attribute('href',DATA['items'][0]['series']['2025FY']['operating_cash_flow']['source_url']+'#page=17')
 page.keyboard.press('Escape');state['mode']='ok'
 for code in ['000425','999999']:
  page.goto(BASE+'/companies/'+code,wait_until='networkidle')
  expect(overview.locator('.financial-trend-metric')).to_have_count(0)
  expect(overview.locator('.enterprise-kpis .profit strong')).to_contain_text('—')
  expect(page.get_by_role('region',name='公司报告与来源')).to_be_visible()
 checks['flows'].append('Wrong-unit gap, quarantined and independent unknown companies never inherit another company numeric data PASS')
 page.goto(BASE+'/financial-comparison',wait_until='networkidle')
 figure=page.locator('.institutional-comparison-figure')
 expect(figure.locator('.annual-company-control')).to_have_count(12)
 page.get_by_role('button',name='公司下一页').click()
 expect(figure.locator('.annual-company-control')).to_have_count(12)
 page.get_by_role('button',name='数值明细',exact=True).click();expect(page.locator('.fc-table')).to_be_visible()
 page.get_by_role('button',name='对照图',exact=True).click()
 page.get_by_label('筛选对比公司').fill('000100');expect(figure.locator('.annual-company-control')).to_have_count(1)
 page.get_by_label('筛选对比公司').fill('')
 page.screenshot(path=str(OUT/'comparison-desktop.png'),full_page=True,animations='disabled')
 checks['flows'].append('Live paired-node comparison, 12-company paging, linked selection, data view and full-filter reset PASS')
 for path in ['/companies/000100','/reports','/financial-comparison','/companies','/login']:
  page.set_viewport_size({'width':1740,'height':1200});page.goto(BASE+path,wait_until='networkidle')
  for width in [1740,1300,1024,760,390,320]:
   page.set_viewport_size({'width':width,'height':1000});over=page.evaluate('document.documentElement.scrollWidth>innerWidth')
   checks['layout'].append({'path':path,'width':width,'overflow':over});assert not over,(path,width)
 page.set_viewport_size({'width':1740,'height':1200});page.goto(BASE+'/reports',wait_until='networkidle')
 page.evaluate("document.documentElement.style.zoom='2'");assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.evaluate("document.documentElement.style.zoom='1'")
 for name,path in [('company','/companies/000100'),('reports','/reports')]:
  mobile=context.new_page()
  mobile.set_viewport_size({'width':390,'height':844});mobile.goto(BASE+path,wait_until='networkidle')
  if name=='reports':
   mobile.locator('.institutional-report-title').first.click();expect(mobile.locator('.institutional-report-dialog')).to_be_visible();mobile.keyboard.press('Escape')
  mobile.get_by_role('button',name='打开导航',exact=True).click();expect(mobile.locator('#portal-mobile-navigation')).to_be_visible();mobile.keyboard.press('Escape')
  mobile.screenshot(path=str(OUT/f'{name}-mobile.png'),full_page=True,animations='disabled');mobile.close()
 checks['flows'].append('Five routes at six widths, 200% zoom, mobile report preview and navigation PASS')
 assert not checks['page_errors'],checks['page_errors']
 browser.close()
(OUT/'browser-checks.json').write_text(json.dumps(checks,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps(checks,ensure_ascii=False))

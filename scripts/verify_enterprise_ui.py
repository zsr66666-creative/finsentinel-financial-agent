"""Enterprise UI regression: mocked session/catalog plus a supplied read-only comparison snapshot.
No production writes. COMPARISON_TEST_FIXTURE must point to a local comparison response.
"""
import os,json,copy
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
OUT=Path(os.environ['PORTAL_TEST_ARTIFACTS']);OUT.mkdir(parents=True,exist_ok=True)
DATA=json.loads(Path(os.environ['COMPARISON_TEST_FIXTURE']).read_text('utf-8'))
YEARS=[2018,2019,2020,2022,2023,2024,2025]
SCOPES=[]
for code,name,years in [('000100','TCL科技',YEARS),('000425','徐工机械',[2024,2025]),('999999','独立测试公司',[2025])]+[(f'{i:06d}',f'目录测试公司{i}',[2024,2025]) for i in range(1000,1020)]:
 for y in years:SCOPES.append(dict(company_code=code,company_name=name,industry='机械制造' if code=='000425' else '电子制造',period=f'{y}FY',chunk_count=12,documents=[dict(document_id=f'{code}-{y}',document_sha256='a'*64,pages=[5,8],chunk_count=12,total_pages=200,coverage_kind='selected_pages',source_statuses=[])]))
state={'mode':'ok'}
def api(route):
 path=urlparse(route.request.url).path;status=200
 if path=='/api/v1/auth/session':body={'user':{'id':'fixture','username':'fixture','nickname':'研究员','role':'viewer','enabled':True,'must_change_password':False,'avatar':None},'csrf_token':'fixture'}
 elif path=='/api/v1/evidence/scopes':body={'items':SCOPES,'total':len(SCOPES),'model':'BAAI/bge-small-zh-v1.5@7999e1d3359715c523056ef9478215996d62a620'}
 elif path=='/api/v1/financial-comparison':
  body=copy.deepcopy(DATA)
  if state['mode']=='missing':body['items'][0]['series']['2024FY']['net_profit']['unit']='USD'
 elif path.startswith('/api/v1/companies/') and not path.endswith('/metrics'):
  code=path.split('/')[4];body={'id':code,'name':next((s['company_name'] for s in SCOPES if s['company_code']==code),'测试公司'),'industry':'电子制造','data_mode':'real_corpus'}
 else:body={'items':[],'total':0}
 route.fulfill(status=status,content_type='application/json',body=json.dumps(body))
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('PORTAL_TEST_BROWSER'))
 context=browser.new_context(viewport={'width':1760,'height':1160});context.route('**/api/v1/**',api)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:3201/reports',wait_until='networkidle')
 expect(page.locator('.enterprise-report-card')).to_have_count(12)
 assert len(set(page.locator('.enterprise-report-card').evaluate_all('es=>es.map(e=>e.dataset.tone)')))==7
 global_input=page.get_by_role('searchbox',name='搜索已索引公司名称或代码')
 assert global_input.evaluate('e=>getComputedStyle(e.parentElement).backgroundColor')=='rgb(255, 250, 241)'
 page.screenshot(path=str(OUT/'reports-desktop.png'),animations='disabled')
 source=page.locator('.report-card-source summary').first;source.focus();page.keyboard.press('Enter');expect(page.locator('.report-card-source').first).to_have_attribute('open','')
 page.keyboard.press('Enter')
 page.get_by_label('筛选报告年度').select_option('2024')
 assert all(t=='2024FY' for t in page.locator('.report-period-tag').all_text_contents())
 page.get_by_label('筛选报告行业').select_option('机械制造');expect(page.locator('.enterprise-report-card')).to_have_count(1)
 page.get_by_role('button',name='重置筛选').click();expect(page.locator('.enterprise-report-card')).to_have_count(12)
 for width in [1760,1300,1024,760,390,320]:
  page.set_viewport_size({'width':width,'height':1160});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('reports',width)
 page.set_viewport_size({'width':390,'height':1000});page.screenshot(path=str(OUT/'reports-mobile.png'),animations='disabled')
 page.set_viewport_size({'width':1760,'height':1160});page.get_by_label('外观主题').select_option('dark');page.screenshot(path=str(OUT/'reports-dark.png'),animations='disabled');page.get_by_label('外观主题').select_option('light')
 page.evaluate("document.documentElement.style.zoom='2'");assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.evaluate("document.documentElement.style.zoom='1'")
 page.goto('http://127.0.0.1:3201/companies/000100',wait_until='networkidle')
 overview=page.get_by_role('region',name='公司财务概览')
 expect(overview.locator('.financial-trend-metric')).to_have_count(2)
 expect(page.get_by_role('heading',name='公司风险告警',exact=True)).to_have_count(0)
 expect(page.locator('.company-section-nav a[href="#company-alerts"]')).to_have_count(0)
 expect(overview.locator('.enterprise-kpis .profit strong')).to_contain_text('45.17')
 expect(overview.locator('.enterprise-kpis .cash strong')).to_contain_text('440.22')
 assert overview.locator('.trend-line').count()==2
 expect(page.get_by_role('button',name='运行可审计分析')).to_be_visible()
 form=page.locator('form.financial-analysis-controls');expect(form).to_have_attribute('method','get');expect(form).to_have_attribute('action','/companies/000100#financial-analysis-results')
 page.screenshot(path=str(OUT/'company-desktop.png'),animations='disabled')
 for width in [1760,1300,1024,760,390,320]:
  page.set_viewport_size({'width':width,'height':1160});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),('company',width)
 page.set_viewport_size({'width':390,'height':1000});page.screenshot(path=str(OUT/'company-mobile.png'),animations='disabled')
 page.set_viewport_size({'width':1760,'height':1160});page.get_by_label('外观主题').select_option('dark');assert page.locator('.portal-main').bounding_box()['x']==208;assert page.locator('.portal-sidebar').bounding_box()['y']==60;page.screenshot(path=str(OUT/'company-dark.png'),animations='disabled');page.get_by_label('外观主题').select_option('light')
 page.evaluate("document.documentElement.style.zoom='2'");assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.evaluate("document.documentElement.style.zoom='1'")
 state['mode']='missing';page.reload(wait_until='networkidle');expect(overview.locator('.financial-trend-metric.profit')).to_contain_text('未提供');assert overview.locator('.financial-trend-metric.profit .trend-line').count()==2
 state['mode']='ok'
 for cid in ['000425','999999']:
  page.goto('http://127.0.0.1:3201/companies/'+cid,wait_until='networkidle');expect(overview.locator('.financial-trend-metric')).to_have_count(0);expect(overview.locator('.enterprise-kpis .profit strong')).to_contain_text('—');expect(page.get_by_role('region',name='公司报告与来源')).to_be_visible()
 assert not errors,errors
 browser.close()
print('PASS 7 stable year hues, year/industry/reset filtering, ivory search, keyboard disclosures, company identity and quarantine, missing-value gaps, native analysis form, six widths, dark theme, 200% CSS zoom; fixture APIs only')

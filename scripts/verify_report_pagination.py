"""Report library pagination browser regression. Synthetic indexed-scope APIs only."""
import json,os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
SCOPES=[dict(company_code=f'{i:06d}',company_name=f'测试公司{i:02d}',industry='电子制造' if i%2 else '机械制造',period=f'{y}FY',chunk_count=12,documents=[dict(document_id=f'{i}-{y}',document_sha256='a'*64,pages=[5,8],chunk_count=12,total_pages=200,coverage_kind='selected_pages',source_statuses=[])]) for i in range(1,32) for y in [2024,2025]]
state={'mode':'ok'}
def api(route):
 path=urlparse(route.request.url).path
 if path=='/api/v1/auth/session':body={'user':{'id':'fixture','username':'fixture','nickname':'研究员','role':'viewer','enabled':True,'must_change_password':False,'avatar':None},'csrf_token':'fixture'}
 elif path=='/api/v1/evidence/scopes':body={'items':SCOPES if state['mode']=='ok' else [],'total':len(SCOPES),'model':'BAAI/bge-small-zh-v1.5@7999e1d3359715c523056ef9478215996d62a620'}
 else:body={'items':[],'total':0}
 route.fulfill(status=200,content_type='application/json',body=json.dumps(body))
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('PORTAL_TEST_BROWSER'))
 context=browser.new_context(viewport={'width':1600,'height':1000});context.route('**/api/v1/**',api)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(os.environ.get('PORTAL_TEST_URL','http://127.0.0.1:3201')+'/reports',wait_until='networkidle')
 catalog=page.get_by_role('region',name='报告目录',exact=True)
 expect(catalog.locator('.portal-report-row')).to_have_count(12)
 pager=catalog.get_by_role('navigation',name='报告列表分页')
 expect(pager).to_contain_text('每页 12 份');expect(pager.get_by_label('上一页报告',exact=True)).to_be_disabled()
 seen=[]
 for n in range(1,7):
  expect(catalog.locator('.portal-report-row')).to_have_count(2 if n==6 else 12)
  seen += catalog.locator('.portal-report-row').evaluate_all("rows=>rows.map(r=>r.querySelector('h3').textContent+' '+(r.querySelector('.report-period-tag')?.textContent??''))")
  if n<6:pager.get_by_label('下一页报告',exact=True).click()
 assert len(seen)==len(set(seen))==62
 expect(pager.get_by_label('下一页报告',exact=True)).to_be_disabled()
 pager.get_by_label('上一页报告',exact=True).click();expect(catalog.locator('.portal-list-count')).to_contain_text('第 5 / 6 页')
 catalog.get_by_label('筛选公司名称或代码').fill('000001')
 expect(catalog.locator('.portal-report-row')).to_have_count(2);expect(catalog.locator('.portal-list-count')).to_contain_text('第 1 / 1 页')
 expect(pager.get_by_label('下一页报告',exact=True)).to_be_disabled()
 expect(catalog.get_by_role('link',name='阅读报告原文 →').first).to_have_attribute('href',__import__('re').compile('company_code=000001.*period=2024FY'))
 catalog.get_by_label('筛选公司名称或代码').fill('')
 pager.get_by_label('第 2 页报告',exact=True).click()
 pager.get_by_label('第 3 页报告',exact=True).click()
 catalog.get_by_label('筛选报告行业').select_option('机械制造');expect(catalog.locator('.portal-list-count')).to_contain_text('第 1 / 3 页')
 catalog.get_by_label('筛选公司名称或代码').fill('不存在')
 expect(catalog).to_contain_text('当前筛选没有匹配结果');expect(pager).to_have_count(0)
 catalog.get_by_label('筛选公司名称或代码').fill('');catalog.get_by_label('筛选报告行业').select_option('all')
 for width in [1600,1024,760,390,320]:
  page.set_viewport_size({'width':width,'height':1000})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  expect(pager.get_by_label('下一页报告',exact=True)).to_be_visible()
 page.set_viewport_size({'width':1600,'height':1000});page.get_by_label('外观主题').select_option('dark')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.get_by_label('外观主题').select_option('light')
 page.goto(os.environ.get('PORTAL_TEST_URL','http://127.0.0.1:3201')+'/companies',wait_until='networkidle')
 expect(page.locator('.portal-company-row')).to_have_count(12)
 expect(page.get_by_role('navigation',name='公司列表分页')).to_contain_text('每页 12 家')
 assert not errors,errors
 browser.close()
print('PASS report pagination 12x5+2, no duplicates/omissions, boundaries, search/industry reset, source locator, no-result state, five widths, dark theme, company paging retained; fixture APIs')

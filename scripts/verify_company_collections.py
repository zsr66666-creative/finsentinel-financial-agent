"""Company collections / evidence workspace regression. Synthetic APIs only.
Start a production frontend on port 3201; install Python playwright.
PORTAL_TEST_BROWSER can point to an installed Chromium browser.
"""
import json,os,tempfile
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect
OUT=Path(os.environ.get('PORTAL_TEST_ARTIFACTS',tempfile.gettempdir()));OUT.mkdir(parents=True,exist_ok=True)
PERIODS=['2017FY','2018FY','2019FY','2020FY','2023FY','2024FY','2025FY']
SCOPES=[dict(company_code=c,company_name=n,industry='电子制造',period=y,chunk_count=108,documents=[dict(document_id=c+y,document_sha256='a'*64,pages=[1,2],chunk_count=108,total_pages=200,coverage_kind='selected_pages',source_statuses=[])]) for c,n in [('000100','TCL科技'),('000157','中联重科')] for y in PERIODS]
METRICS=[dict(id=f'{y}-{m}',company_id='000100',period=y,metric=m,value='4516783411.00' if m=='net_profit' else '44021698580.00',unit='CNY',currency='CNY',statement_scope='consolidated',source_page=108,source_url='https://static.cninfo.com.cn/finalpage/2026-01-01/test.PDF',excerpt='测试来源摘录：保持原始精度。',document_sha256='a'*64) for y in PERIODS for m in ['net_profit','operating_cash_flow']]
state={'mode':'ok','requests':[]}
def api(route):
 path=urlparse(route.request.url).path
 status=200
 if path=='/api/v1/auth/session':
  body={'user':{'id':'preview','username':'preview','nickname':'研究员','role':'viewer','enabled':True,'must_change_password':False,'avatar':None},'csrf_token':'preview'}
 elif path=='/api/v1/evidence/scopes':body={'items':SCOPES,'total':len(SCOPES),'model':'BAAI/bge-small-zh-v1.5@7999e1d3359715c523056ef9478215996d62a620'}
 elif path.endswith('/metrics'):body={'items':METRICS,'total':len(METRICS)}
 elif path=='/api/v1/companies/000100':body={'id':'000100','name':'TCL科技','industry':'消费电子 / 电子制造','market':'SZ','data_mode':'real_corpus'}
 elif path.startswith('/api/v1/evidence/search/'):
  payload=route.request.post_data_json;state['requests'].append(payload)
  if state['mode']=='error':status=503;body={'detail':'fixture unavailable'}
  else:
   candidates=[dict(chunk_id=f"fixture-{payload['company_code']}-{payload['period']}-{i}",bm25_rank=i if i!=3 else None,vector_rank=4-i,provenance=dict(company_code=payload['company_code'],period=payload['period'],page=100+i,text=f'候选原文 {i}\n应收账款账面余额与坏账准备。原始金额：9,007,199,254,740,993.01 元。\n'+('很长的来源上下文，用来核对原文与币种。'*50 if i==1 else '第二行内容保持不变。'),statement_scope='consolidated' if i!=2 else 'parent',document_sha256='a'*64,source_status='indexed',source_url='https://static.cninfo.com.cn/finalpage/2026-01-01/test.PDF')) for i in [1,2,3]]
   if state['mode']=='mismatch':candidates[0]['provenance']['company_code']='999999'
   body={'items':[] if state['mode']=='empty' else candidates,'warnings':['仅覆盖已索引片段。'],'retrieval_mode':'hybrid','duration_ms':84.3,'encoding_ms':12.5}
 elif path.endswith('/history') and route.request.method=='POST':body={'id':'history-fixture'}
 else:body={'items':[],'total':0,'limit':30,'offset':0}
 route.fulfill(status=status,content_type='application/json',body=json.dumps(body))

with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('PORTAL_TEST_BROWSER'))
 context=browser.new_context(viewport={'width':1600,'height':1050});context.route('**/api/v1/**',api)
 page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:3201/companies/000100',wait_until='networkidle')
 collection=page.locator('.metric-collection')
 expect(collection.get_by_role('heading',name='财务数据合集',exact=True)).to_be_visible()
 expect(collection.locator('.financial-source-cards article')).to_have_count(2)
 expect(collection.locator('.metric-collection-detail>header h3')).to_have_text('2025FY')
 collection.get_by_role('button',name='2025FY 2 条指标').click()
 collection.get_by_role('button',name='2017FY 2 条指标').click()
 expect(collection.locator('.metric-collection-detail>header h3')).to_have_text('2017FY')
 collection.get_by_label('筛选财务指标').select_option('net_profit')
 expect(collection.locator('.financial-source-cards article')).to_have_count(1)
 expect(collection.locator('.financial-source-cards article>strong')).to_have_text('4,516,783,411.00 元')
 collection.get_by_role('button',name='查看证据 →').click()
 expect(collection.locator('dialog[open]')).to_be_visible()
 expect(collection.locator('dialog')).to_contain_text('测试来源摘录')
 expect(collection.locator('dialog a')).to_have_attribute('href',__import__('re').compile('.*#page=108'))
 collection.locator('dialog').get_by_role('button',name='关闭',exact=True).click()
 collection.get_by_label('筛选财务指标').select_option('all')
 page.get_by_label('公司报告期').select_option('2024FY')
 expect(collection.locator('.metric-collection-detail>header h3')).to_have_text('2024FY')
 expect(collection.locator('.metric-period-list button')).to_have_count(1)
 page.get_by_label('公司报告期').select_option('all')
 panel=page.locator('.retrieval-card');panel.get_by_label('报告期',exact=True).select_option('2025FY')
 panel.get_by_role('button',name='在线检索证据 →').click()
 expect(panel.locator('.evidence-candidate-directory li')).to_have_count(3)
 expect(panel.locator('.evidence-original-text')).to_have_text(state['requests'] and '候选原文 1\n应收账款账面余额与坏账准备。原始金额：9,007,199,254,740,993.01 元。\n'+'很长的来源上下文，用来核对原文与币种。'*50)
 expect(panel).to_contain_text('仅覆盖已索引片段。')
 panel.get_by_label('选择候选 1 进行对比').check();panel.get_by_label('选择候选 2 进行对比').check()
 expect(panel.get_by_label('选择候选 3 进行对比')).to_be_disabled()
 panel.get_by_role('button',name='并排对比（2/2）').click()
 expect(panel.locator('.evidence-comparison-grid>article')).to_have_count(2)
 expect(panel.locator('.evidence-comparison-grid')).to_contain_text('合并报表')
 expect(panel.locator('.evidence-comparison-grid')).to_contain_text('母公司报表')
 expect(panel.locator('.evidence-comparison-grid')).to_contain_text('9,007,199,254,740,993.01')
 for width in [2372,1600,1300,1024,768,760,390,320]:
  page.set_viewport_size({'width':width,'height':1050})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  assert panel.evaluate('(e)=>e.getBoundingClientRect().left>=0'),width
  assert collection.evaluate('(e)=>e.getBoundingClientRect().left>=0'),width
 page.set_viewport_size({'width':1600,'height':1050});page.get_by_label('外观主题').select_option('dark')
 assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.get_by_label('外观主题').select_option('light')
 page.screenshot(path=str(OUT/'company-evidence-v13-comparison.png'),full_page=True,animations="disabled")
 panel.get_by_role('button',name='返回原文浏览').click()
 panel.get_by_label('选择候选 1 进行对比').uncheck()
 expect(panel.get_by_label('选择候选 3 进行对比')).to_be_enabled()
 panel.get_by_label('报告期',exact=True).select_option('2024FY')
 expect(panel.locator('.evidence-candidate-directory')).to_have_count(0)
 for mode,expected in [('empty','当前范围未返回候选片段'),('error','编码或检索服务暂不可用'),('mismatch','检索结果与请求的公司或报告期不一致')]:
  state['mode']=mode;panel.get_by_role('button',name='在线检索证据 →').click()
  expect(panel).to_contain_text(expected)
  expect(panel.locator('.evidence-candidate-directory')).to_have_count(0)
 state['mode']='ok';panel.get_by_role('button',name='在线检索证据 →').click()
 expect(panel.get_by_label('选择候选 1 进行对比')).not_to_be_checked()
 expect(panel.get_by_role('button',name='并排对比（0/2）')).to_be_disabled()
 page.get_by_label('收起侧边栏',exact=True).click();page.wait_for_timeout(250)
 assert page.locator('.portal-sidebar').bounding_box()['width']==72
 page.evaluate('window.scrollTo(0,0)');page.wait_for_timeout(250)
 page.screenshot(path=str(OUT/'company-collection-v13.png'),full_page=True,animations="disabled")
 page.screenshot(path=str(OUT/'company-evidence-v13.png'),full_page=True,animations="disabled")
 page.set_viewport_size({'width':390,'height':844});page.evaluate('window.scrollTo(0,0)');page.screenshot(path=str(OUT/'company-evidence-v13-mobile.png'),full_page=True,animations="disabled")
 assert not errors,errors
 browser.close()
print('PASS company collections, raw precision, source dialog, filters, evidence selection/comparison/reset, scope rejection, empty/503 states, eight widths, dark theme and collapsed rail; fixture APIs only')

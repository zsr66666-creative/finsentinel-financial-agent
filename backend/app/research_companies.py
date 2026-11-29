"""Issuer identity/business labels, never a claim that documents are indexed."""
RESEARCH_COMPANIES = {
    '000100': dict(company_name='TCL科技', legal_name='TCL科技集团股份有限公司', industry='消费电子/电子制造', market='SZSE'),
    '000157': dict(company_name='中联重科', legal_name='中联重科股份有限公司', industry='工程机械', market='SZSE'),
    '000425': dict(company_name='徐工机械', legal_name='徐州工程机械集团有限公司', industry='工程机械', market='SZSE'),
    '000528': dict(company_name='柳工', legal_name='广西柳工机械股份有限公司', industry='工程机械', market='SZSE'),
    '000725': dict(company_name='京东方A', legal_name='京东方科技集团股份有限公司', industry='电子制造', market='SZSE'),
    '002241': dict(company_name='歌尔股份', legal_name='歌尔股份有限公司', industry='电子制造', market='SZSE'),
    '002475': dict(company_name='立讯精密', legal_name='立讯精密工业股份有限公司', industry='电子制造', market='SZSE'),
    '002555': dict(company_name='三七互娱', legal_name='三七互娱网络科技集团股份有限公司', industry='互联网游戏', market='SZSE'),
    '002230': dict(company_name='科大讯飞', legal_name='科大讯飞股份有限公司', industry='人工智能', market='SZSE'),
    '002600': dict(company_name='领益智造', legal_name='广东领益智造股份有限公司', industry='电子制造', market='SZSE'),
    '300115': dict(company_name='长盈精密', legal_name='深圳市长盈精密技术股份有限公司', industry='电子制造', market='SZSE'),
    '300433': dict(company_name='蓝思科技', legal_name='蓝思科技股份有限公司', industry='电子制造', market='SZSE'),
    '002055': dict(company_name='得润电子', legal_name='深圳市得润电子股份有限公司', industry='电子制造', market='SZSE'),
    '002273': dict(company_name='水晶光电', legal_name='浙江水晶光电科技股份有限公司', industry='电子制造', market='SZSE'),
    '002351': dict(company_name='漫步者', legal_name='深圳市漫步者科技股份有限公司', industry='电子制造', market='SZSE'),
    '002384': dict(company_name='东山精密', legal_name='苏州东山精密制造股份有限公司', industry='电子制造', market='SZSE'),
    '002402': dict(company_name='和而泰', legal_name='深圳和而泰智能控制股份有限公司', industry='电子制造', market='SZSE'),
    '002456': dict(company_name='欧菲光', legal_name='欧菲光集团股份有限公司', industry='电子制造', market='SZSE'),
    '002463': dict(company_name='沪电股份', legal_name='沪士电子股份有限公司', industry='电子制造', market='SZSE'),
    '002635': dict(company_name='安洁科技', legal_name='苏州安洁科技股份有限公司', industry='电子制造', market='SZSE'),
    '002681': dict(company_name='奋达科技', legal_name='深圳市奋达科技股份有限公司', industry='电子制造', market='SZSE'),
    '002916': dict(company_name='深南电路', legal_name='深南电路股份有限公司', industry='电子制造', market='SZSE'),
    '002938': dict(company_name='鹏鼎控股', legal_name='鹏鼎控股（深圳）股份有限公司', industry='电子制造', market='SZSE'),
    '002947': dict(company_name='恒铭达', legal_name='苏州恒铭达电子科技股份有限公司', industry='电子制造', market='SZSE'),
    '300136': dict(company_name='信维通信', legal_name='深圳市信维通信股份有限公司', industry='电子制造', market='SZSE'),
    '300207': dict(company_name='欣旺达', legal_name='欣旺达电子股份有限公司', industry='电子制造', market='SZSE'),
    '300408': dict(company_name='三环集团', legal_name='潮州三环（集团）股份有限公司', industry='电子制造', market='SZSE'),
    '300679': dict(company_name='电连技术', legal_name='深圳市电连技术股份有限公司', industry='电子制造', market='SZSE'),
    '300735': dict(company_name='光弘科技', legal_name='惠州光弘科技股份有限公司', industry='电子制造', market='SZSE'),
    '601138': dict(company_name='工业富联', legal_name='富士康工业互联网股份有限公司', industry='电子制造', market='SSE'),
    '603160': dict(company_name='汇顶科技', legal_name='深圳市汇顶科技股份有限公司', industry='电子制造', market='SSE'),
}

ANALYSIS_COMPANIES = {
    code: RESEARCH_COMPANIES.get(code, {
        'company_name': name, 'legal_name': name, 'industry': '电子制造', 'market': 'SZSE'
    })
    for code, name in {
        '000100': 'TCL科技', '000157': '中联重科', '000425': '徐工机械', '000528': '柳工',
        '000725': '京东方A', '002055': '得润电子', '002241': '歌尔股份', '002273': '水晶光电',
        '002351': '漫步者', '002384': '东山精密', '002402': '和而泰', '002456': '欧菲光',
        '002463': '沪电股份', '002475': '立讯精密', '002600': '领益智造', '002635': '安洁科技',
        '002681': '奋达科技', '002916': '深南电路', '002938': '鹏鼎控股', '002947': '恒铭达',
        '002230': '科大讯飞', '002555': '三七互娱', '300115': '长盈精密', '300136': '信维通信',
        '300207': '欣旺达', '300408': '三环集团', '300433': '蓝思科技', '300679': '电连技术',
        '300735': '光弘科技', '601138': '工业富联', '603160': '汇顶科技',
    }.items()
}

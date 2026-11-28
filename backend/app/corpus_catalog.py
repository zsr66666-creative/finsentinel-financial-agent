"""A coverage catalog derived exclusively from actually indexed evidence."""
import json

from sqlalchemy import inspect, text
from sqlalchemy import select

from app.online_query import MODEL_ID
from app.research_companies import RESEARCH_COMPANIES
from app.store import MODELS


def list_scopes(engine):
    scopes = {}
    if not inspect(engine).has_table('document_chunk_embeddings'):
        return dict(items=[], total=0, model=MODEL_ID)
    identities = dict(RESEARCH_COMPANIES)
    if inspect(engine).has_table('companies'):
        with engine.connect() as conn:
            for row in conn.execute(select(MODELS['companies'])):
                company = row.payload or {}
                code = str(company.get('code') or company.get('id') or '')
                if not code:
                    continue
                known = identities.get(code, {})
                stored_name = company.get('name') or company.get('company_name')
                stored_industry = company.get('industry')
                stored_market = company.get('market') or company.get('exchange')
                identities[code] = {
                    'company_name': (stored_name if stored_name and stored_name != code
                                     else known.get('company_name') or code),
                    'legal_name': company.get('legal_name') or known.get('legal_name'),
                    'industry': (stored_industry if stored_industry not in (None, '', '待标注', '未标注', code)
                                 else known.get('industry') or '待标注'),
                    'market': (stored_market if stored_market not in (None, '', '待标注', '未标注', code)
                               else known.get('market') or '未标注'),
                }
    with engine.connect() as conn:
        rows = conn.execution_options(stream_results=True).execute(text('''SELECT provenance
            FROM document_chunk_embeddings WHERE model=:model AND dimensions=512'''), {'model': MODEL_ID})
        for row in rows:
            p = json.loads(row.provenance) if isinstance(row.provenance, str) else row.provenance
            if not p or not isinstance(p.get('text'), str) or not p['text'].strip():
                continue
            company, period, page = p.get('company_code'), p.get('period'), p.get('page')
            if not company or not period or type(page) is not int or page < 1:
                continue
            identity = identities.get(company, dict(company_name=company, industry='待标注', market='未标注'))
            scope = scopes.setdefault((company, period), dict(company_code=company,
                **identity, period=period, chunk_count=0, documents={}))
            scope['chunk_count'] += 1
            key = (p.get('document_id'), p.get('document_sha256'))
            coverage = p.get('coverage') or {}
            document = scope['documents'].setdefault(key, dict(document_id=key[0], document_sha256=key[1],
                pages=set(), chunk_count=0, source_statuses=set(), total_pages=coverage.get('total_pages'),
                coverage_kind='selected_pages' if coverage else 'indexed_fragments'))
            document['pages'].add(page)
            document['chunk_count'] += 1
            document['source_statuses'].add(p.get('source_status', 'unreviewed'))
    items = []
    for _, scope in sorted(scopes.items()):
        documents = []
        for document in scope['documents'].values():
            document['pages'] = sorted(document['pages'])
            document['source_statuses'] = sorted(document['source_statuses'])
            if document['total_pages'] == len(document['pages']):
                document['coverage_kind'] = 'all_text_pages'
            documents.append(document)
        scope['documents'] = sorted(documents, key=lambda d: (d['document_id'] or '', d['document_sha256'] or ''))
        items.append(scope)
    return dict(items=items, total=len(items), model=MODEL_ID)

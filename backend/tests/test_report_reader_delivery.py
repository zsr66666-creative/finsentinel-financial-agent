from pathlib import Path
import ast
from types import SimpleNamespace
ROOT=Path(__file__).resolve().parents[2]


def test_pdf_frame_repair_works_without_global_regex_import():
    script=(ROOT/'deploy/ecs/repair-pdf-frame-offline.sh').read_text(encoding='utf-8')
    embedded=script.split("python3 - <<'PY'\n",1)[1].rsplit('\nPY',1)[0]
    tree=ast.parse(embedded)
    policy=next(n.value.value for n in tree.body if isinstance(n,ast.Assign)
                and any(isinstance(t,ast.Name) and t.id=='new' for t in n.targets))
    assert policy in (ROOT/'backend/app/main.py').read_text(encoding='utf-8')
    old="        response.headers['X-Frame-Options'] = 'DENY'"
    for newline in ['\n','\r\n']:
        source=('def middleware(request, response):\n'+old+'\n        return response\n').replace('\n',newline)
        patched=source.replace(old,policy)
        namespace={}
        exec(compile(patched,'legacy-backend','exec'),namespace)
        for path,status,mime,expected in [
            ('/api/v1/evidence/documents/'+'a'*64+'/pdf',200,'application/pdf','SAMEORIGIN'),
            ('/api/v1/evidence/documents/'+'a'*64+'/pdf',206,'application/pdf','SAMEORIGIN'),
            ('/api/v1/evidence/documents/'+'a'*64+'/pdf',404,'application/json','DENY'),
            ('/api/v1/companies',200,'application/json','DENY')]:
            response=SimpleNamespace(status_code=status,headers={'content-type':mime})
            request=SimpleNamespace(method='GET',url=SimpleNamespace(path=path))
            namespace['middleware'](request,response)
            assert response.headers['X-Frame-Options']==expected

def test_reader_installer_preserves_private_research_and_operations():
    s=(ROOT/'deploy/ecs/install-report-reader-offline.sh').read_text(encoding='utf-8')
    assert '99-zzz-report-reader.conf' in s
    assert 'scripts.manage_research_library check' in s
    assert 'scripts.manage_research_library migrate' not in s
    assert s.index('systemctl start finsentinel-ops-restore.service') < s.index('switch_started=1')
    assert 'systemctl disable' not in s
    assert 'PASS preserved operations' in s
    assert 'AUTH_COOKIE_SECURE=true' in s

def test_reader_smoke_is_readonly_and_trusted_tls():
    s=(ROOT/'scripts/report_reader_acceptance.py').read_text(encoding='utf-8')
    assert 'ssl.create_default_context()' in s
    assert 'POST' not in s
    assert "'/reader'" in s
    assert '/api/v1/evidence/reader' in s

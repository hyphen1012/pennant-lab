"""One bounded, deliberately seeded QA fixture. No AI, network, repo writes, or deployment.
The candidate and test suite are fixed independently. Only the exact known
failure fingerprint permits one deterministic patch inside a private temp dir.
"""
import hashlib, json, os, pathlib, subprocess, sys, tempfile

BASE='''def next_action(round_number, quality):
    if not isinstance(round_number, int) or not 1 <= round_number <= 3:
        return 'held'
    if quality == 'pass':
        return 'awaiting_human'
    if quality == 'fail' and round_number < 3:
        return 'repair'
    return 'held'
'''
OLD='if not isinstance(round_number, int) or not 1 <= round_number <= 3:'
NEW='if type(round_number) is not int or not 1 <= round_number <= 3:'
# Intentionally independent acceptance cases: never edited during repair.
TEST='''import json,unittest
from candidate import next_action
CASES=[(1,'pass','awaiting_human'),(1,'fail','repair'),(2,'fail','repair'),(3,'fail','held'),(3,'pass','awaiting_human'),(0,'fail','held'),(4,'fail','held'),(-1,'fail','held'),(True,'fail','held'),(False,'fail','held'),(1.0,'pass','held'),('1','pass','held'),(None,'fail','held'),(1,None,'held'),(2,'unknown','held'),(1,'PASS','held')]
class Acceptance(unittest.TestCase):
    def test_matrix(self):
        for i,(round_number,quality,expected) in enumerate(CASES):
            with self.subTest(case=i):
                self.assertEqual(next_action(round_number,quality),expected)
if __name__=='__main__':
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(Acceptance)
    result=unittest.TextTestRunner(verbosity=2).run(suite)
    failures=[str(t) for t,_ in result.failures];errors=[str(t) for t,_ in result.errors]
    print(json.dumps(dict(cases=len(CASES),failures=failures,errors=errors,tests_run=result.testsRun,success=result.wasSuccessful()),sort_keys=True))
    raise SystemExit(0 if result.wasSuccessful() else 1)
'''
EXPECTED_FAILURE='test_matrix (__main__.Acceptance.test_matrix) (case=8)'

def need(condition,reason):
    if not condition: raise RuntimeError(reason)

def sha(raw):return hashlib.sha256(raw).hexdigest()
def canon(v):return json.dumps(v,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode()
def write_once(path,raw):
    with path.open('xb') as f:f.write(raw)
    need(path.read_bytes()==raw,'readback')

def run(out):
    out=pathlib.Path(out).absolute();need(not out.exists(),'existing_receipt');out.mkdir(mode=0o700,parents=True)
    base=BASE.encode();harness=TEST.encode();write_once(out/'candidate-r1.txt',base);write_once(out/'acceptance.txt',harness)
    with tempfile.TemporaryDirectory(prefix='ops162-fixture-') as tmp:
        folder=pathlib.Path(tmp);write_once(folder/'acceptance.py',harness)
        def test(source,n):
            need(n in (1,2),'round_limit');q=folder/'candidate.py';q.write_bytes(source)
            need(q.read_bytes()==source and (folder/'acceptance.py').read_bytes()==harness,'source_binding')
            result=subprocess.run([sys.executable,'-B','acceptance.py'],cwd=folder,env={'PATH':os.defpath,'LANG':'C','PYTHONDONTWRITEBYTECODE':'1'},stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=8,check=False)
            need(result.returncode in (0,1) and len(result.stdout)+len(result.stderr)<16384,'unknown_test_result')
            row=json.loads(result.stdout);need(type(row) is dict and row['cases']==16 and row['tests_run']==1 and row['errors']==[] and row['success']==(result.returncode==0),'test_result')
            write_once(out/f'round{n}.stdout',result.stdout);write_once(out/f'round{n}.stderr',result.stderr)
            return dict(round=n,candidate_sha256=sha(source),test_sha256=sha(harness),exit_code=result.returncode,stdout_sha256=sha(result.stdout),stderr_sha256=sha(result.stderr),**row)
        first=test(base,1)
        need(first['exit_code']==1 and first['failures']==[EXPECTED_FAILURE],'unrecognized_defect_held')
        need(BASE.count(OLD)==1,'patch_scope');candidate=BASE.replace(OLD,NEW).encode();need(candidate!=base and len(candidate)<4096,'patch_size')
        write_once(out/'candidate-r2.txt',candidate)
        second=test(candidate,2);need(second['success'] is True and second['failures']==[],'candidate_not_passed')
        need((out/'candidate-r1.txt').read_bytes()==base and (out/'acceptance.txt').read_bytes()==harness,'original_changed')
    report=dict(schema='OPS162_REPAIR_FIXTURE',work='ops162-round-budget-bool-fixture',source='synthetic_test_fixture',repair='exact_type_guard',run_id=os.environ.get('GITHUB_RUN_ID','local'),head=os.environ.get('GITHUB_SHA','local'),run_attempt=os.environ.get('GITHUB_RUN_ATTEMPT','1'),rounds=[first,second],max_rounds=3,rounds_consumed=2,round3_started=False,automatic_repair=True,independent_test_unchanged=True,original_retained=True,decision='awaiting_human',dispatch_permitted=False,external_ai_permitted=False,release_permitted=False,automation_complete=False,shipping_changed=False)
    write_once(out/'report.json',canon(report));print(canon(report).decode())

if __name__=='__main__':
    need(len(sys.argv)==2,'output_path_required');run(sys.argv[1])

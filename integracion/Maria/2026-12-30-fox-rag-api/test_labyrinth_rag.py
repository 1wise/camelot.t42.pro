import json,os,tempfile,unittest,hashlib
from pathlib import Path
from unittest.mock import patch
from pydantic import ValidationError
from fastapi import HTTPException
from fox_crawler import api,labyrinth_rag as lr,observatory as o,rag

class FoxRagTests(unittest.TestCase):
    def test_token(self):
        with tempfile.TemporaryDirectory() as td:
            Path(td,'fox-rag-token').write_text('a'*64)
            env={'CREDENTIALS_DIRECTORY':td}
            self.assertTrue(lr.authorized('Bearer '+'a'*64,env))
            self.assertFalse(lr.authorized('Bearer '+'b'*64,env))
            self.assertFalse(lr.authorized('Bearer '+'a'*64,{}))
        with patch.object(lr,'authorized',return_value=False):
            with self.assertRaises(HTTPException) as cm:api.labyrinth_rag(lr.Request(profile='data',purpose='puck_narrative'),None)
            self.assertEqual(cm.exception.status_code,401)
    def test_request_privacy(self):
        for key,val in [('sessionId','secret'),('query','secret'),('url','https://example.org'),('team','secret')]:
            with self.assertRaises(ValidationError):lr.Request(profile='data',purpose='puck_narrative',**{key:val})
        with self.assertRaises(ValidationError):lr.Request(profile='admin',purpose='puck_narrative')
        with self.assertRaises(ValidationError):lr.Request(profile='data',purpose='miniyo')
    def verify(self,result,collection):
        self.assertEqual(result['collection'],collection)
        hits=json.loads(result['contextJson'])
        self.assertEqual(hashlib.sha256(result['contextJson'].encode()).hexdigest(),result['contextSha256'])
        self.assertLessEqual(len(hits),3)
        self.assertLessEqual(sum(len(x['text']) for x in hits),2100)
        self.assertTrue(all(x['collection']==collection and hashlib.sha256(x['text'].encode()).hexdigest()==x['textSha256'] for x in hits))
        return hits
    def test_atlas_never_reads_observatory(self):
        def no():raise AssertionError('Puck must not read observatory')
        for profile in lr.PROFILES:
            d=lr.retrieve(lr.Request(profile=profile,purpose='puck_narrative'),no)
            hits=self.verify(d,'atlas')
            self.assertEqual(len(hits),3)
            self.assertTrue(all(x['status']=='fictional_training_concept' for x in hits))
            self.assertIsNone(d['snapshotGeneratedAt'])
    def test_mariane_public_snapshot_only(self):
        policy=o.load_policy()['fr-cert-avis']
        e={'id':'a'*64,'title':'Mantenimiento Linux configuración sistemas','publisher':'CERT-FR','published':'2026-12-30','licence':policy['licence'],'url':'https://www.cert.ssi.gouv.fr/avis/CERTFR-2026-AVI-1234/','rightsEvidence':policy['rightsEvidence'],'sourceId':'fr-cert-avis','tags':['sistemas','linux'],'channelFormat':'RSS','tagEngine':{'version':'test'}}
        # Canonical source URL as accepted by the configured publisher.
        e['url']='https://cert.cyber.gouv.fr/avis/CERTFR-2026-AVI-1234/'
        d=lr.retrieve(lr.Request(profile='systems',purpose='mariane_analysis'),lambda:{'generatedAt':'2026-12-30T14:30:00+00:00','entries':[e]})
        hits=self.verify(d,'observatorio')
        self.assertEqual(len(hits),1);self.assertEqual(hits[0]['source'],e['url'])
        self.assertEqual(hits[0]['status'],'syndicated_document_not_local_incident')
        self.assertEqual(d['snapshotGeneratedAt'],'2026-12-30T14:30:00+00:00')
if __name__=='__main__':unittest.main()

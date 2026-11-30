import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getDocuments } from '../../api/api';
import { CardHead, PageHead, useLoad, useToast } from '../../components/ui';
// P03 · 자료 등록 (DOC-01~09, SPACE-01)
export default function Documents() {
    const nav = useNavigate();
    const [docs] = useLoad(getDocuments);
    const [checked, setChecked] = useState({ 11: true, 14: true, 10: true, 13: true, 15: true });
    const [ocr, setOcr] = useState('공정 설비 12종의 측정값을 1분 단위로 수집하는 API를 설계했다. 센서 재전송으로 중복 저장이 발생해…');
    const [toast, show] = useToast();
    const github = docs?.filter(d => d.docType === 'GITHUB') ?? [];
    const files = docs?.filter(d => d.docType !== 'GITHUB') ?? [];
    return (<>
      <PageHead title="마이페이지 · 내 자료" desc="등록한 자료에서 텍스트를 뽑아 공고 요건과 비교해요. 스캔한 PDF나 이미지 증빙도 OCR로 읽어요.">
        <button className="btn primary" onClick={() => show('자료 추가 창을 열어요 (DOC-02 · DOC-03)')}>자료 추가</button>
      </PageHead>
      <div className="split">
        <div className="col">
          <div className="card">
            <CardHead title="GitHub 저장소" sub="README · 코드 · PR 내용을 읽어요"/>
            {github.map(d => (<div key={d.documentId} className="list-row" style={{ borderLeft: '2px solid var(--line)', paddingLeft: 14 }}>
                <div><b>{d.title}</b><div className="small muted">{d.meta}</div></div><span className="spacer"/><span className="badge b-green">{d.status}</span>
              </div>))}
          </div>
          <div className="card">
            <CardHead title="문서" sub="PDF · 이미지 · 파일당 20MB"/>
            {files.map(d => (<div key={d.documentId} className="list-row card" style={{ padding: '12px 16px', marginBottom: 10 }}>
                <span className="badge b-blue" style={{ padding: '8px 6px' }}>PDF</span>
                <div><b>{d.title}</b><div className="small muted">{d.meta}</div></div><span className="spacer"/><span className="badge b-green">{d.status}</span>
              </div>))}
          </div>
          <div className="card">
            <CardHead title="추출된 텍스트 확인" sub="포트폴리오_v3.pdf · p.5 (OCR)"/>
            <div className="info" style={{ display: 'block', borderLeft: '3px solid var(--blue)' }}>
              <b>추출 결과</b>
              <textarea className="input" style={{ minHeight: 70, marginTop: 6, background: 'transparent', border: 'none', padding: 0 }} value={ocr} onChange={e => setOcr(e.target.value)}/>
            </div>
            <div className="row" style={{ marginTop: 10 }}><span className="small muted">잘못 읽힌 글자는 고칠 수 있어요. 고친 텍스트로 다시 비교해요.</span><span className="spacer"/>
              <button className="btn" onClick={() => show('추출 텍스트를 저장했어요 (DOC-08)')}>저장</button></div>
          </div>
        </div>
        <div className="col">
          <div className="card">
            <CardHead title="경험 공간으로 옮길 자료" sub="체크한 자료만 옮겨요"/>
            {docs?.map(d => (<label key={d.documentId} className="list-row" style={{ cursor: 'pointer' }}>
                <input type="checkbox" checked={!!checked[d.documentId]} onChange={e => setChecked({ ...checked, [d.documentId]: e.target.checked })}/>
                {d.docType === 'GITHUB' ? `GitHub · ${d.title}` : d.title}<span className="spacer"/><span className="badge b-blue">비교에 사용</span>
              </label>))}
            <button className="btn primary block" style={{ marginTop: 12 }} onClick={() => nav('/p/space/importing')}>경험 공간으로 옮기기</button>
          </div>
          <div className="info"><span className="i">i</span><div><b>세 자료를 경험 공간으로 옮겨요</b>이력서 · 포트폴리오 · GitHub으로 나눠 마인드맵처럼 보여주고, 언제든 고칠 수 있어요.</div></div>
        </div>
      </div>
      {toast}
    </>);
}

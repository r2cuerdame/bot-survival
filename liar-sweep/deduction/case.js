(function () {
  const time = { start: 22 * 60 + 14, end: 22 * 60 + 15 };
  const entranceBand = 'blue';

  const groups = [
    { id: 'file', title: '사건 파일' },
    { id: 'alibi', title: '알리바이' },
    { id: 'chat', title: '대화 기록' },
  ];
  const records = [
    { id: 'file-video', group: 'file', title: '보관실과 방송실 영상', source: 'CCTV 원본', text: '22:14~22:15 사이 보관실로 들어온 사람은 한 명뿐이다. 원본을 꺼내는 모습이 찍혔지만 얼굴은 선반에 가렸다. 같은 시간대 방송실 고정 영상에는 리허설 담당자가 자리를 뜨지 않고 계속 보인다. 참가자 이름은 리허설 확인표에 있다.' },
    { id: 'file-door', group: 'file', title: '보관실 출입기록', source: '시설팀 원본', text: '보관실의 유일한 출입구는 동문이다. 22:14에 파란 출입띠로 한 번 열렸다. 빨간 띠는 동문에서 인식되지 않는다. 출입띠는 훼손 없이 벗을 수 없으며 사건 전후 교체·훼손 기록은 없다.' },
    { id: 'alibi-yunseo', group: 'alibi', title: '윤서의 리허설 확인표', source: '방송팀 서명', text: '방송실 고정 영상의 22:13~22:16 리허설 담당자는 음향 기사 윤서 한 명이다. 시작과 종료가 같은 영상으로 남아 있다.' },
    { id: 'alibi-sera', group: 'alibi', title: '세라의 출입띠 수령표', source: '안내 데스크 서명', text: '표 담당 세라는 폐관까지 빨간 출입띠를 찼다. 폐관 점검에서 세라 본인의 띠와 일련번호가 수령표의 빨간 띠와 일치했다.' },
    { id: 'alibi-minjae', group: 'alibi', title: '민재의 서면 진술', source: '22:30 서명', text: '“22:14에 동문에서 테이프 점검을 하려다가 취소했습니다. 그날 동문으로 들어간 적은 없습니다.”' },
    { id: 'alibi-haein', group: 'alibi', title: '해인의 점검 계정', source: '시설팀 배정표', text: '영상 점검 계정 ‘파도’의 배정자는 해인이다. 배정표에는 점검 장소가 영사실로 적혀 있다. 영사실과 보관실은 별개의 방이다.' },
    { id: 'chat-check', group: 'chat', title: '영사실 영상 점검', source: '당직자 보관 기록', text: '22:13~22:16 · 당직자 “파도 님, 영사실 장비 점검 완료. 본인 얼굴과 영사실이 3분 동안 화면에 계속 잡혔고 통화가 끊기지 않았습니다. 제가 지금 옆에 있으니 바로 확인 서명할게요.”' },
    { id: 'chat-minjae', group: 'chat', title: '동문 앞 작업 채팅', source: '22:14 민재 계정', text: '민재 “방금 파란 띠로 동문 열고 보관실 안에 들어왔어. 원본은 내가 확인할 테니 기다려.” 메시지는 시설팀에 보존된 원본이다.' },
  ];
  const suspects = [
    { id: 'yunseo', name: '윤서', job: '음향 기사', portrait: 'portrait_0_yunseo.webp', away: { start: 1333, end: 1336, proof: ['file-video', 'alibi-yunseo'] } },
    { id: 'sera', name: '세라', job: '표 담당', portrait: 'portrait_1_sera.webp', band: { color: 'red', proof: ['file-door', 'alibi-sera'] } },
    { id: 'minjae', name: '민재', job: '자료 관리', portrait: 'portrait_2_minjae.webp', contradiction: ['alibi-minjae', 'chat-minjae'] },
    { id: 'haein', name: '해인', job: '영사 기사', portrait: 'portrait_3_haein.webp', away: { start: 1333, end: 1336, proof: ['alibi-haein', 'chat-check'] } },
  ];
  const explanations = {
    yunseo: '보관실에서 테이프가 사라진 동안 윤서는 방송실 리허설 영상에 계속 찍혔다.',
    sera: '보관실 동문은 파란 띠로 열렸다. 세라가 폐관까지 착용한 띠는 빨간색이었다.',
    haein: '‘파도’는 해인이다. 당직자가 보관한 점검 기록에 해인이 사건 내내 영사실에 있었다고 적혀 있다.',
    minjae: '민재는 동문으로 들어간 적이 없다고 서명했다. 22:14 채팅에서는 파란 띠로 동문을 열고 보관실에 들어왔다고 했다. 그때 영상에 찍힌 출입자는 한 명이었다.',
  };

  function exclusion(suspect) {
    const { away, band } = suspect;
    if (away && away.start <= time.start && away.end >= time.end) return away.proof;
    if (band && band.color !== entranceBand) return band.proof;
    return null;
  }

  function matches(expected, selected) {
    return Boolean(expected && expected.length === selected.size && expected.every(id => selected.has(id)));
  }

  const caseFile = { groups, records, suspects, explanations, exclusion, matches };
  if (typeof module === 'object') module.exports = caseFile;
  else globalThis.caseFile = caseFile;
}());

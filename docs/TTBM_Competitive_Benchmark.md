# TTBM 공개 제품 벤치마킹 / 기능 설계 기준
조사일: 2027-01-01 전후. 공개 홈페이지, 공식 가이드와 공개 예시 화면, 스토어, 공개 후기만 사용. 경쟁사 회원 가입/실방/실계정 접속/유료 결제/비공개 소스 접근 없음. 공개 화면의 예시 데이터는 실제 고객 데이터로 보지 않는다.

## 1. 결론
TTBM과 가장 겹치는 서비스는 StreamKin(팬별 기억), TikLays(후원 CRM/후속 연락), StreamBuddy(실시간 채팅·종료 직후 기억 선별)다. 기능 존재 자체를 차별점이라고 말할 수 없다. 시장에서 방어 가능한 방향은 기존 방송 도구를 대체하지 않는 조용한 개인 업무 비서: **라이브에서 팬을 알아보고, 방송 후 5분 내 감사·약속·전달자료를 정리하고, 다음 방송에 약속과 기억을 다시 불러오는 개인 PC 프로그램**. 현재 TTBM은 데모 데이터로 해당 흐름 일부 구현 및 TikFinity 로컬 연결 성공. 실방 이벤트 스키마와 장기간 자료 일관성은 미확인. 매트릭스는 발견된 기능 단위(53개), 출시 전 체크와 단계별 구현 기준이지 운영 적용 승인이 아니다.

## 2. 경쟁 제품별 공개 사용 흐름과 가져올 기능
표기: '화면' = 공식 스크린샷/예시 UI 또는 공개 설명에 표시된 화면 구조. '설명' = 공식 기능 설명. 모든 계정 내부 동작은 별도 미검증, '추론'은 아래 TTBM 제안. 타 서비스 디자인·문구 복제 금지.

### 2.1 StreamKin — 직접 기억 경쟁사
출처 [TikTok LIVE](https://streamkin.com/tiktok-live), [제품](https://streamkin.com/), [요금](https://app.streamkin.com/pricing), [개인정보](https://streamkin.com/privacy-policy), [약관](https://streamkin.com/terms-of-service).
- 전: 본인 @핸들을 입력하고 자기 LIVE 채팅에 1회 인증 코드를 보내 소유 확인. 앱 비밀번호 요구 안 하는 read-only. 대시보드를 열고 방송 시작. 방송 자동 시작/종료 추적.
- 중: 채팅을 시간순 일렬 목록 대신 사람 카드로 묶고, 메시지·최근 관찰 날짜·첫/재방문 표식·메모·태그·후원 표식·AI 요약을 새 메시지 시 노출. 공식 예시에는 직전 대화 맥락에서 질문하는 프롬프트도 등장. 닉네임 이전 기록 유지. (화면/설명) TTBM: 일반 채팅 목록 + 팬 클릭시 맥락 패널을 제공하고, 관심팬의 마지막 확인 기억/미완료 약속만 짧게 표시. 관찰 전 닉네임·숫자 ID 매칭 추측 금지.
- 후: 방송별 채팅/참석/후원 합계 및 이전 세션 검색. 팬별 요약, 관심 태그·수동 메모. 가격 설명의 과거 구간 내역 보관/내보내기는 유료 차등. (설명) TTBM: 로컬 자료 자체 보관/삭제/백업은 무료 기본 기능.
- 공개 가격 €0(15 프로필, 30일 내역, AI 3일) / €5(100명, 25회 수동 AI, 60일) / €15(무제한, 자동 AI, 6개월) / €30(1년 및 일괄 내보내기). 가격 페이지의 플랫폼 이름은 Twitch/YouTube 중심이라 TikTok에 동일 한도 적용 여부 미확인.
- 한계: 개인정보 페이지는 TikTok 연결을 비공식으로 명시. 숨겨진 메시지/구독 기간은 파악 불가. 홈페이지의 AI는 이용자 속성 추정을 광고하기도 하는데, TTBM은 근거 없는 성격·민감정보 추정 제외. [공개 사용자 수요](https://www.reddit.com/r/stream/comments/1lnajzg): 닉네임 기억의 어려움에 공감한 댓글, 실제 유료 사용은 아님.

### 2.2 TikLays — CRM 운영 흐름의 직접 벤치마크
출처 [전체 안내](https://tiklays.com/how-to), [전체 기능](https://tiklays.com/features), [CRM](https://tiklays.com/how-to/how-to-use-the-gifter-crm), [방문자](https://tiklays.com/how-to/how-to-see-everyone-who-visited-your-tiktok-live), [시청 분석](https://tiklays.com/how-to/how-to-see-your-tiktok-live-analytics), [정보 대시보드](https://tiklays.com/how-to/how-to-use-your-tiklays-intelligence-dashboard-and-alerts), [플랜](https://tiklays.com/how-to/which-tiklays-plan-should-i-choose), [API](https://tiklays.com/docs/api).
- 전: 초기 화면에서 사용자 연결/상태/설정. 테스트/미리보기. 공개 안내에 PC 검사와 별도 원격 제어가 있다. 본인 @명 연결.
- 중: 채팅·후원·팔로우·공유·구독·입장·좋아요, 참여자 목록. 최근/누적 후원 금액, 팬 방문 시간, 참여 중 여부, 포인트 등. 일반 채팅 및 후원 알림, 자동 감사·환영, 효과·TTS·게임은 이미 강점. 매트릭스는 사용자 니즈에 맞춰 해당 자동화/송출을 명확히 제외.
- 후, CRM: 열 단위로 월간/전체 금액, 후원자 단계, 최근 방문, 최근 후원, 변동, 다음 연락 날짜. 사람 목록에서 신규(14일), 조용한 시청자, 휴면 후원자, VIP 등 직접 필터/열 정렬. 3회 방문하고 후원하지 않은 일반 팬도 별도 관리. 팬 상세에 포인트 지급/회수 이력·차단·VIP 설정. 문구 템플릿에서 감사·다시 인사·다음 방송 알림을 사용자가 고르고 직접 보낸다고 설명. TTBM: 돈 없이 관계를 유지하는 사람도 동일한 팬; 기존 초안/완료 흐름과 연결한다. 휴면 분류 기준을 기계적으로 복사하지 말고 관찰 기간 및 사용자 설정으로 설명.
- 후, 통계: 방송 30개·12주 추세와 방문/후원/신규/최고 동시/시청 시간. 재방문과 이탈 분석, 방송별 기록. 가이드의 0~100 평가는 지표 합성 방식이 불명확하므로 복제하지 않는다. 시청 시간은 완전한 관측 없이는 집계 곤란; 추측 금지.
- 가격: Basic 무료 공개 안내에 CRM, 방문자, 방송 이력, 분석, 13 widgets 및 31 games. 세부 분석 범위에 공식 안내 간 차이 존재, 실제 계정에서 검증 필요. Premium·LIVE Pro·Group·Shadow Watch·Agency는 확장 기능. API 키/쿼터/권한은 계정 필요; TTBM에는 미연동. 외부 후원자 추적/상대방 공략은 채택하지 않는다.

### 2.3 StreamBuddy — 방송 종료 후보 검토의 경쟁사
출처 [제품](https://trystreambuddy.com/), [브랜드/기능 범위](https://trystreambuddy.com/brand), [TikTok 연결 한계](https://trystreambuddy.com/tiktok-twitch-chat), [사후 검토](https://trystreambuddy.com/viewer-retention-analytics), [요금](https://trystreambuddy.com/pricing), [창업자 후기](https://www.reddit.com/r/u_TryStreamBuddy/comments/1x8jz2y/were_building_streambuddy_in_public_heres_what/).
- 전: 계정 연결, 웹/데스크탑/OBS 독립 공간. 멀티 플랫폼 한 화면.
- 중: 플랫폼 뱃지 있는 통합 메시지, 클릭 후 프로필, 기억/태그/충성·구독/후원 내역. 사이트 일반 설명과 TikTok 전용 안내의 장기 기억 범위가 다름. TikTok은 해당 방송과 짧은 이후 검토 기간 중심이며, 방송 종료 후 저장할 사람을 선별함. (설명) TTBM: 종료 후 기억 후보와 감사·약속·파일 할 일을 한 페이지에서 분리 검토하고, 미완료 상태가 다음 방송에 연결되게 한다.
- 개인 메모 등 내부 정보를 공개 송출 자료와 분리. TikTok 채팅 read-only, 채팅·관리 명령은 타 플랫폼 일부만. 공식 요금 페이지에서 유료+무료 체험 확인, 정확한 금액은 계정 진입하지 않고 확인 불가. 개발자 공개 글에서 초기 실사용자 연결 끊김을 직접 인정.
- TTBM 채택: 작은 맥락 패널, 후속 검토, 기억 저장/무시/수정, 별도 방송 모니터. 멀티 플랫폼/자동 운영/외부 moderation은 보류.

### 2.4 TikFinity — 연동과 실시간 안정성 벤치마크
출처 [공식](https://tikfinity.com/), [초기 설정](https://blog.tikfinity.com/tikfinity-setup/), [좋아요 순위](https://blog.tikfinity.com/tiktok-top-liker/), [모바일 공식 스토어](https://play.google.com/store/apps/details?id=com.streamtv.tikstream), [Discord](https://discord.com/servers/tikfinity-998276626716577832), [iOS 공개 후기](https://apps.apple.com/us/app/tikfinity-mobile-alerts-tts/id6578448936?platform=iphone&see-all=reviews), [독립 사용기](https://michaelwhitberry.com/tikfinity-vs-tikops-2026/).
- 전: 본인 @핸들 연결, 상태 점검. Windows 로컬 연결, Event API, 브라우저/데스크탑 중복 세션 감지 및 takeover, 이벤트 시뮬레이터/개별 시험. TTBM: 연결 체크 버튼·로컬 소켓 수신 표시·실제 방송 상태/테스트 표시를 우선.
- 중: 후원/좋아요/팔로우/채팅/구독/입장/첫 참여 등 이벤트 기반 TTS/알림/게임/키 입력, 송출 화면 효과, 실시간 순위, 포인트. 이는 방송 도구의 강점이며 그대로 구현할 이유가 없다. TTBM은 본인 방송에 한한 수신·팬 기록만 목적.
- 후: 포인트·방송 랭킹은 주요 기능이지만 팬별 사적 기억/약속 실무 집중은 아님. 사용자가 이미 TikFinity 활용 가능하므로 대체보다는 독립 연결.
- 공개 모바일 free 3 sound alerts/일 75 TTS, Pro 별도. 데스크탑/모바일 구독이 별도라는 혼란; TTBM 요금·기능 잠금은 한눈에 표시. 현재 공식 Play 4.4/12.2K 리뷰/100만+ 설치, Discord 94,890명(서버 온라인 12,836, 앱 MAU 아님). 회사 발표 가입자 290만(https://www.trendingtopics.eu/streamtv-tikfinity-tiktok-live-en/), 회사 채용페이지 active 100만+ 기간 불명(https://own3d.jobs.personio.de/job/260908?language=en).
- 독립 후기: 2026-12-03 Android 업데이트 후 TTS 무음/입장 누락, 12-24 촬영 집중 가능하다는 긍정. iOS 12-12 채팅 공백 뒤 연결 중단, 결제/권한 불만 2025-11-26. 일부 Reddit에서 이벤트 시뮬레이터/실제 동작 차이. 단일 후기만으로 빈도 추정 금지; TTBM 테스트에 실제/가상 차이, 장시간 무이벤트, 재연결, 소스 종료를 별도 고려.
- 현재 TTBM read-only WS 성공/config 및 state 확인. 실방 chat/gift/sub event 0. 공식 시뮬레이터도 외부 API 미수신. 사용자 실방 승인/실수신 검증/상용 허가 확인 전 실제 기록 기능 완료로 주장 금지.

### 2.5 TikData — 후원 기록과 통계
출처 [FAQ](https://tikdata.live/faq/), [크리에이터](https://tikdata.live/creators/), [가격](https://tikdata.live/pricing/).
- 전: 공개 @handle 추가, 다음 방송부터 관측, 과거 미수집 방송 복구 불가.
- 중/후: 영구 후원자 프로필/별명 변화/생애 후원/요일×시간 및 활동 온도, 방송별 후원, 수입/시청/팔로우/댓글/배틀, 인기 지역/순위, 이탈 알림, PDF·CSV.
- 가격 7일 $10, 개인 $29.95/월, 기관 $199/10명, $399/25명, $999/100명; SaaS 결제 정보 공개됨. 실제 사용 규모·후기 검증 불가. 다른 브라질 TikData와 혼동 금지.
- 가져올 것: 관찰 기반 최근 활동, 방송별·팬별 선택 가능한 합계, 시간대 히트맵은 후순위. 익명 팬 신원 추적/타인 방송 이동 추적/배틀 결과 분석/수익 보장은 제외.

### 2.6 TikStats.app — 이벤트 타임라인
출처 [제품](https://tikstats.app/).
- 제품 소개에 creator list, stream counters/timeline/gifts/viewers/goals/battles, 팬 상세 메시지·likes·follow·shares·gift·fan/superfan joins·high-value events, 배틀별 점수/기여자 표시.
- 팬 상세 시간순 통합 이벤트가 중요: 팬의 소통과 후원 맥락을 하나의 날짜 묶음으로 보고 종류 필터. TTBM은 단일 팬 기록+방송 선택에 집중.
- 가입 계정 내부와 요금/사용량/독립 리뷰는 미확인. 동명 G2 업체는 FlaiData로 제외. 스크린샷·제품 설명은 구현 주장이지 실기능 인증 아님.

### 2.7 TikMonitor — 방송 이벤트의 재생과 요약
출처 [About](https://tikmonitor.com/about), [가이드](https://tikmonitor.com/docs), [실시간 기능](https://tikmonitor.com/live-monitor), [가격](https://tikmonitor.com/pricing), [App Store](https://apps.apple.com/us/app/tikmonitor-live-stats-tracker/id6840942193).
- 추적 목록 및 알림, 실시간 수입 추정/방송시청수/채팅/선물, 종료 후 총합과 팬 순위, 모바일 잠금화면, 시계열과 영상 재생 위치 연동, 키워드/단어 알림.
- Free 1명, Starter $7.99, Studio $24.99 (웹); iPhone 평가 2개. 업체 공개 페이지 2026-12-14 기준 227,000+ 방송, 7,800+ 추적 대상(고객 수 아님), 32,000+ 영상 보관. App Store 2026-12-03 알림 테스트 충돌 수정 내역.
- TTBM: 자기 방송 이벤트 타임라인/기억과 타임스탬프 연결, 운영자가 모니터링 공백을 볼 수 있도록 표시. 자동 타 방송 추적·영상 저장·타팬 코멘트 알림은 제외. 영상은 사용자 소유 파일을 선택하는 기능으로 범위 제한.

### 2.8 TikRadar — 조회·내보내기/관측 한계
출처 [작동 구조](https://tikradar.io/how-it-works/), [대시보드 기능](https://tikradar.io/features/), [분석](https://tikradar.io/analytics/), [문서](https://tikradar.io/docs/), [가격](https://tikradar.io/pricing/), [보안](https://tikradar.io/security/), [자체 표본](https://tikradar.io/blog/tiktok-live-shared-gifters/).
- 공개 스크린샷: 목록, 방송·선물순위, 체류 추정 및 채팅 읽기, 달력, 시간순 댓글, CSV/XLSX/TXT/PDF, 언어/시간대/테마, 공개 URL·권한 이력.
- 1명/30일 $50(구간 할인 있음). 공개 표본 17명은 2026-10-25 자체 분석 대상, MAU 아님. 접속이 늦으면 첫 메시지/선물 누락 명시. 댓글 내역 보관 제한 약 30일. 데이터 수익 환산은 정산과 다름. TTBM: 자료 내보내기/기간과 단위/시작 전 미관측 알림. 공개 팬 프로필/개인 후원정보 공유 및 타 방송 추적은 채택하지 않음.

### 2.9 TikStage — 중요한 화면 흐름과 사후 회고
출처 [모든 기능](https://www.tikstage.com/features), [Live Connection](https://www.tikstage.com/features/live-connection), [Live Monitor](https://www.tikstage.com/features/live-monitor), [Points](https://www.tikstage.com/features/points-leaderboards), [Dashboard](https://www.tikstage.com/features/dashboard), [Analytics](https://www.tikstage.com/features/analytics), [Recaps](https://www.tikstage.com/features/recaps), [약관](https://www.tikstage.com/terms).
- 전: 데스크탑에서 TikTok 로그인 후 이미 시작된 본인 방송 연결, 초록색 연결 표시 및 활동 필터, 최신 30개 이벤트, 접속 기술 로그 복사. 연결 중단 자동 재연결. TTBM는 인증/로그를 앱에 직접 저장하지 않는 read-only 유지.
- 중: 별도 좁은 모니터에 상태/시청자/다이아/경과/팬 최고, 참여자·중요한 사건·후원·채팅, 클릭시 이번 방송/전체 활동. 관리/차단/채팅 발송은 권한과 확인이 필요하지만 TTBM 범위에서 제외.
- 후: 첫 화면 오늘/최근7일/상위팬 최근12기프트, 기간별 후원 데이터, 실제 정산과 추정액 별도. 팬별 과거 후원 이관 및 점수 조정은 기존 방송 자료를 합치는 용도. 무료 Points 제한 3,000명/250,000다이아 이후 추가 계산 멈춤(데이터 삭제 없음), 이후 무료 recap 일부가 비게 되는 설계는 TTBM의 핵심 데이터에 잠금 금지 근거.
- **후속 감사 영상**: 공식 화면 예시에서 방송 리스트 왼쪽, 오른쪽 세로 영상 미리보기/장면과 4가지 스타일, 10~35초 1080×1920 무음 MP4 수동 다운로드, 게시용 문구 복사. 최근 10개 보관. TTBM: 사용자 사진/영상·팬 공개표시 동의 범위의 자료를 관리하며, 자동 편집은 후순위; 자동 게시 금지. 이 기능이 단순 텍스트 CRM과 분리될 유력 후보.

## 3. 새 TTBM UI 구조 (원안 디자인, 벤치마크에서 독립)
- 상단: 연결 여부, 방송 상태, 실제/검수, 최근 실제 이벤트, 연결 끊김 경고, 연결 진단, 설정.
- 방송 화면: 정확한 수신 범위 내 오늘 방송 시간·확인된 참여·선물 단위. 시간순 이벤트 목록 + 검색/종류. 옆에는 클릭한 사람의 마지막 기억·미완료 약속·이전 출현, 빠른 메모.
- 사람: 목록에서 이름/즐겨찾기/미완료약속/마지막 관찰/첫 방문/태그+검색. 세부 페이지에서 기본 정보/최근 기억/약속/타임라인/선물·구독(관찰됨만)/자료.
- 방송 기록: 날짜별 세션, 시작/종료/연결 공백, 통계, 이벤트 검색. 세션 삭제는 명시적 확인·백업.
- 방송 마감: 팬별 그룹으로 새 기억 후보 / 감사/약속/보낼 자료; 후보 각각 수정·저장/제외. 다음 할 일 날짜 지정/실행 완료/취소. 초안 복사만; DM 전송으로 보이는 버튼 금지. 같은 방송 반복 열기에서 중복 생성 방지.
- 설정: 사용자명 연결, 테스트 모드, 로컬 저장 위치·백업/복구, 보존/삭제, 언어/시간대, 개인정보 비공개. 현 검정 테마 유지. 개인 내용을 송출로 내보내는 기능은 없음.

## 4. 추론 기반 데이터 구조 (공개 프로덕트 코드 추정 아님)
팬: platform + stable_id (nullable) + current_handle + verified_alias_history; first_seen,last_seen,last_gift_seen,observed_session_count; favorite,tag. 닉네임/동명이인만으로 자동 병합 금지.
방송: local_session_id,source_room_id,start,end,connection_status,observed_from,missing_intervals,source_kind(received/test),clock_timezone.
활동: source_event_id,session,fans_key,event_type,occurred_at,received_at,event_text_minimal,quantity,gift_unit_type,streak_id,finalized,source. 중복·재연결·콤보 완료 확인.
기억: fan_key,text,source_event_id,created_at,updated_at,confirmed_by_user,status. AI 후보도 자동 영구 저장 금지.
후속: ID,fan,session,kind(thanks/promise/photo/video/follow-up),due_at,created_at,source_memory,status,completed_at,notes. 초안/첨부는 사용자 기기 내 저장.
정산 단위: coin ≠ diamond ≠ cash payout. 정산 원본 접근이 없는 경우 현금 수익액을 사실로 표시하지 않음.
개인정보 제한: 본인 방송, 필요한 맥락만, 원본 장기 보관은 설정/필요 범위/조건 검토. 삭제시 검색/파생기억/백업 처리 확인. 외부 서버 전송은 별도 명시 승인/정책 검토. 비공식 연결의 상용 권리 미확립.

## 5. 실제 테스트 계획과 완료 조건
P0 (0~1차): 1) 실제 방송 승인 후 1개 확인 세션에서 채팅·후원·입장/팔로우·구독은 실제 발생한 종류만 수신 검증; 이벤트 원본은 실제 개인 메시지 전체 공유 금지, 필드명/종류 검수. 2) 가상 입력 1,000+ 이벤트/3시간 실행, 중복/지연/순서 교란/연결 종료/재연결/정상종료 반복 테스트. 3) 20분 무이벤트→수신 재시작, 사이 구간 불확실성 명시. 4) 콤보 1→2→3→종료/중복 최종/초기 누락. 단위 혼합 금지. 5) 동일 계정 닉네임 변경과 동명 다른 계정, ID 없음, 익명 조건 확정되지 않으면 별도. 6) 기록/메모/약속/후원 내역의 수정·삭제, 승인 전 후보 미저장, 종료 후 작업 중복 방지, 입력XSS, 차단된 API 접근. 7) DB 재실행 후 복원/백업 내보내기/삭제 취소. 8) 실제 화면 1440/1920 PC 및 작은 모니터에서 방송자 작업 가리지 않음. 9) 무후원 팬에게도 감사·기억 기능 동일. 10) 프로덕션 상용 API/약관 확인 전 출시 기능 제한.
P1 (실사용): 7~14일 5~10명 소규모 스트리머 사용 검수. 자발적으로 재방문하는지, 방송 직후 마감시간(목표 중간값 5분 이하), 약속 누락률, 후보 수정·제외율, 실제 이벤트 포착률, 연결 끊김/유실 확인. 기록 정확도가 최우선. 0건 후원도 쓸 수 있어야 함.
P2 (확장): 기억 후보 AI, 통계와 시간대 추세, 자체 원본 자료를 활용한 감사 카드/세로 영상, 별도 작은 모니터. 사용자가 자동 발송하지 않는 흐름으로 개선. 데이터 권한·저장 비용 확정 후.
제외: 다른 창작자 감시, 후원 경쟁 상대 공략·팬 개인 신상, 위험한 자동 DM/메시지 송신, 과한 게임/오버레이/팀 에이전시. 기존 도구를 연결할 수 있다면 중복 구현하지 않음.

## 6. 시장 판단과 가격 가설
무료 CRM과 $5~30 경쟁이 이미 있으므로 라이브 기록 및 기본 CRM을 비싸게 받은 뒤 기능을 일부러 제한하는 전략은 설득력이 낮다. TTBM의 무료 로컬 기능은 저장/백업/기본 마감까지 제안. 비용이 생기는 AI나 영상·동기화는 재사용 가치 확인 후 가격 검토. 가장 중요한 실사용 검증만 먼저 수행. 실제 활성 사용자 수 미공개 서비스가 다수이므로 가입·스토어·디스코드·추적 방송수로 매출/시장점유율 환산 금지.

## 7. 관찰 한계
공식 스크린샷과 문서에 있는 공개 예시 화면·설명은 확인했다. 실제 계정 안에서 동작/품질/저장DB를 직접 검증한 것은 없다. 별도 CSV에서 출처·우선순위·난이도·사용자 가치와 제외 기준을 항목별 기록했다. 현 TTBM 저장소/운영 앱 변경 없음.

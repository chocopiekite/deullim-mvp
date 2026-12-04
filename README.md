# 들림

숏츠의 소리 점수 확인, 대사 보완, 영상 행동 기반 효과음 자동 배치와 직접 편집을 제공하는 MVP입니다.

## 공개 주소

https://deullim-mvp.vercel.app

## 배포

GitHub main → Vercel 자동 배포. 빌드 명령 npm run build, 출력 dist. 별도 SceneSound 서비스는 유지합니다.

## 로컬

npm ci
npm run check
npm run dev

## 외부 연결

행동 분석·문맥 해석·CC0 음원 검색은 기존 서버의 들림 전용 API를 사용합니다. 이 저장소에는 API 키를 넣지 않습니다. 사용자 영상은 행동 분석 실행 시에만 TwelveLabs로 전송합니다. 문장 편집은 입력 문장과 선택 클립 정보만 전송하며, 공개된 2초 기능 안내 영상이 모델 입력에 함께 포함됩니다. 무료 계정 할당량 및 요청 제한이 적용됩니다.

샘플 미디어와 모델 라이선스는 dist/licenses에 있습니다.

수정 후 반영: git add . && git commit -m "Update Deullim" && git push origin main

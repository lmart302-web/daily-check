# 정보나님의 하루 체크

제공인력이 날짜별로 식사·투약·수분섭취·배변·놀람·기타를 기록하고, 관련자가 링크로 확인하는 웹 기록장입니다.
빌드 과정 없이 정적 파일(HTML/CSS/JS)로 동작하며, 공유 저장은 Firebase Firestore를 사용합니다.

## 1. 로컬에서 실행 (VS Code)
1. VS Code로 이 폴더를 엽니다.
2. 확장 **Live Server** 설치 후 `index.html` 우클릭 → *Open with Live Server*.
   (ES 모듈을 쓰므로 파일을 더블클릭하지 말고 반드시 서버로 여세요.)
3. Firebase 설정 전에는 **이 기기에만 저장**되는 모드로 동작합니다.

## 2. Firebase 설정 (공유 저장)
1. https://console.firebase.google.com 에서 프로젝트 생성
2. *빌드 → Firestore Database* → 데이터베이스 만들기 (프로덕션 모드, 서울 `asia-northeast3` 권장)
3. *규칙* 탭에 `firestore.rules` 내용을 붙여넣고 게시
4. *프로젝트 설정 → 내 앱 → 웹 앱(</>) 추가* → 표시되는 설정값을 `firebase-config.js`에 입력
5. 새로고침 후 화면 상단에 "✓ 공유 저장소 연결됨"이 보이면 완료

## 3. GitHub에 올리기
```bash
git init
git add .
git commit -m "하루 체크 기록장 첫 버전"
git branch -M main
git remote add origin https://github.com/<내계정>/<저장소이름>.git
git push -u origin main
```

## 4. GitHub Pages로 배포
저장소 *Settings → Pages → Build and deployment*
Source: **Deploy from a branch**, Branch: **main / (root)** → Save.
잠시 후 `https://<내계정>.github.io/<저장소이름>/` 주소로 접속됩니다.

## 보안 참고
- 현재 규칙은 **링크를 아는 누구나 읽고 쓸 수 있습니다.** 건강 정보가 담기므로 링크 공유 범위에 주의하세요.
- 나중에 Firebase Authentication(이메일/구글 로그인)을 붙이고 `firestore.rules`의 TODO 부분으로 바꾸면
  제공인력만 쓰고 나머지는 읽기만 하도록 제한할 수 있습니다.
- Firebase 콘솔의 *사용량 및 결제*에서 예산 알림을 설정해 두면 안전합니다.

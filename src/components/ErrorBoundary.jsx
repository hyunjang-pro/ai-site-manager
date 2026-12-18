import React from 'react';

// 라운드221: 화면 조각(현장·설정·새 현장·공고)을 늦게 불러오는 구조라, 배포 직후
// 옛 화면이 사라진 조각을 부르거나 인터넷이 끊기면 오류가 앱 전체를 빈 화면으로
// 만들었다. 부모님이 빠져나갈 길 없이 막다른 화면에 남지 않게, 큰 글자 안내와
// 다시 열기 버튼 하나로 되돌아올 수 있게 한다. 장부 숫자는 이 폰에 저장돼 있다.
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    // 오류 내용(내부 정보 포함 가능)은 화면에 보여 주지 않는다.
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-canvas px-5">
        <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-sm" role="alert">
          <p className="text-2xl font-black text-ink">화면을 불러오지 못했어요</p>
          <p className="mt-3 text-base font-medium leading-7 text-ink-2">
            인터넷이 끊겼거나 새 버전으로 바뀌는 중일 수 있어요.
            장부 숫자는 이 폰에 저장돼 있으니 사라지지 않습니다.
          </p>
          <button
            type="button"
            className="mt-6 min-h-16 w-full rounded-2xl bg-brand text-xl font-black text-white active:bg-brand-strong"
            onClick={() => window.location.reload()}
          >
            다시 열기
          </button>
          <p className="mt-3 text-sm font-medium leading-6 text-ink-3">
            계속 안 열리면 인터넷 연결을 확인하고 다시 눌러 주세요.
          </p>
        </div>
      </div>
    );
  }
}

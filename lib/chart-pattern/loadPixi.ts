/** 운영 CSP는 eval을 막습니다. Pixi 8은 이 모듈이 먼저 깔려 있어야 eval 없이 셰이더를 만들고, 없으면 초기화에서 던집니다. */
export async function loadPixi() {
    await import("pixi.js/unsafe-eval");
    return import("pixi.js");
}

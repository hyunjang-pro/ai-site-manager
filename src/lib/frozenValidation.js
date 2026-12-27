// 동결 검증셋 v1 (라운드59) — 현장 클러스터 단위 분할, 같은 현장은 전부 동결/개발 중 하나.
// 자격: 범위확인 + 평수>0 + 장소 기록. 튜닝 금지, 라운드 간 비교 전용.
//
// 메타 해석 (2026-12-20 측정 통일에서 명시):
// - 아래 poolAtFreeze·scopeConfirmedRows·eligibleRows·amountBasis·cells는
//   전부 동결 시점(수집 638건) 스냅샷이다. 현재 풀이 아니다.
// - 현재 풀은 referencePool.js의 POOL_META가 정본이고, 어긋남(drift)은
//   replayMeasure.js의 frozenMetaDrift()가 수치로 낸다. 메타를 현재 값으로
//   덮으면 동결 정의가 움직여 라운드 간 비교가 깨지므로 덮지 않는다.
// - FROZEN_VALIDATION_IDS 43건이 동결셋 v1의 정의 그 자체다. ID를 바꾸거나
//   자격·분할 규칙을 바꾸면 v1을 고치지 말고 새 동결셋(v2)으로 만든다.
export const FROZEN_VALIDATION_META = {
  "version": "v1",
  "definition": "자격(범위확인+평수>0+장소 기록) 클러스터 hash%4===0, ID 43건 고정. 튜닝 금지·비교 전용. 정의를 바꾸면 새 동결셋 버전으로 만든다.",
  "poolAtFreeze": {
    "collected": 638,
    "embedded": 437,
    "detail": 246,
    "nodetail": 191,
    "excluded": {
      "C/D등급": 88,
      "평수 없음": 71,
      "폐기물 톤수 없음": 35,
      "범위확인 행과 같은 현장 중복": 7
    }
  },
  "scopeConfirmedRows": 246,
  "eligibleRows": 199,
  "eligibleClusters": 143,
  "frozenClusters": 40,
  "frozenRows": 43,
  "rule": "eligible cluster hash%4===0",
  "amountBasis": {
    "margin0Subtotal": 66,
    "customerOrUnmarked": 133
  },
  "cells": {
    "demolition|full|c|mid": 7,
    "demolition|restore|c|large": 14,
    "demolition|restore|c|mid": 9,
    "demolition|full|r|mid": 8,
    "demolition|partial|r|mid": 12,
    "demolition|partial|c|large": 9,
    "demolition|partial|c|mid": 8,
    "demolition|full|r|large": 4,
    "demolition|restore|c|small": 21,
    "demolition|partial|r|small": 4,
    "demolition|partial|r|large": 1,
    "wallpaper|finish|r|mid": 25,
    "wallpaper|finish|r|small": 3,
    "bathroom|remodel|r|mid": 14,
    "kitchen|remodel|r|small": 2,
    "kitchen|remodel|r|mid": 13,
    "carpentry|-|r|mid": 1,
    "electric|-|r|mid": 1,
    "plumbing|-|r|mid": 2,
    "film|-|r|mid": 1,
    "window|-|r|mid": 3,
    "demolition|partial|c|small": 15,
    "demolition|full|c|large": 6,
    "demolition|full|c|small": 2,
    "wallpaper|finish|r|large": 4,
    "tilewaterproof|-|r|large": 1,
    "bathroom|remodel|r|large": 1,
    "kitchen|remodel|r|large": 1,
    "tilewaterproof|-|r|mid": 5,
    "bathroom|remodel|r|small": 1,
    "tilewaterproof|-|r|small": 1
  }
};
export const FROZEN_VALIDATION_IDS = [
  "X-008",
  "R14-007",
  "R14-010",
  "R14-014",
  "X2-L03",
  "X2-L04",
  "X2-R02",
  "X2-R06",
  "X2-F02",
  "X2-F17",
  "X2-T08",
  "X2-T15",
  "R18-003",
  "R18-007",
  "R18-010",
  "R18-014",
  "R18-018",
  "R18-021",
  "R19-002",
  "R19-006",
  "R19-013",
  "R21-007",
  "R22-002",
  "R23-001",
  "R24-004",
  "R25-003",
  "R27-001",
  "X3-014",
  "X4-012",
  "X4-013",
  "X4-014",
  "X4-028",
  "X4-031",
  "X4-035",
  "X4-039",
  "X6A-003",
  "X6C-001",
  "X6A-006",
  "X6A-017",
  "X6B-004",
  "X6B-008",
  "X6B-011",
  "X6B-019"
];

# 2026-12-31 공개 채보가 없는 채보와 플레이 영상

채보 추출을 다시 하기 전 확인 기록이다. 추출은 하지 않았고 영상 파일도 받지 않았다. 확인 날짜는 모두 2026-12-31 이다.

## 결과

- 운영의 2,190채보(583곡) 가운데 공개 채보가 있는 것은 1,208, 없는 것은 982 다.
- 없는 982 는 결과 zip 이미 있음 61 · 새 영상 있음 297 · 전에 실패한 영상뿐 21 · 영상 없음 603 로 나뉜다.
- 신규 채보 23개는 모두 운영에 등록돼 있다. 공개 2 · 영상 있음 12 · 영상 없음 9 다.
- plum693 의 2026년 Op.3 후보 29개는 모두 Recital 모드라 뺐다.
- 확인한 290채보(299줄)를 추출 대기 목록 `~/noslog-vid2bmap/new_queue_20261231.tsv` 에 넣었다. 위 수는 조사 시점 값이라 오늘 추출된 결과 zip 은 반영하지 않았다.

## 기준

등록과 공개 여부는 사용자가 운영 DB 에서 `~/noslog-vid2bmap/sql/check_new_charts_20261231.sql` 을 실행해 받은 CSV(2,190줄)를 썼다. 곡과 난이도 조합이 BEMANIWiki 全曲リスト 2,190개와 같아 잘린 곳이 없고, 삭제곡이나 지금 게임에 없는 곡도 없었다. CSV 는 읽은 뒤 `~/Downloads` 에서 없어져, 공개 1,208 을 다시 세려면 SELECT 를 다시 실행해야 한다.

| 난이도 | 전체  | 공개  | 공개 없음 |
| ------ | ----- | ----- | --------- |
| Normal | 583   | 137   | 446       |
| Hard   | 583   | 162   | 421       |
| Expert | 583   | 491   | 92        |
| Real   | 441   | 418   | 23        |
| 합     | 2,190 | 1,208 | 982       |

## 네 갈래

| 갈래               | Normal | Hard | Expert | Real | 합  |
| ------------------ | ------ | ---- | ------ | ---- | --- |
| 결과 zip 이미 있음 | 6      | 20   | 27     | 8    | 61  |
| 새 영상 있음       | 114    | 131  | 42     | 10   | 297 |
| 전에 실패한 영상뿐 | 2      | 11   | 5      | 3    | 21  |
| 영상 없음          | 324    | 259  | 18     | 2    | 603 |

- 결과 zip 이미 있음: 콤보 끝값이 운영 노트 수와 같은 zip 이 있다. 다른 난이도 이름으로 저장된 것도 넣었다.
- 새 영상 있음: 그런 zip 이 없고, 뽑아 본 적 없는 직접 캡처 영상이 있다.
- 전에 실패한 영상뿐: 쓸 수 있는 영상이 뽑아 본 것밖에 없다.
- 영상 없음: 쓸 수 있는 영상을 못 찾았다. 실기를 카메라로 찍은 영상, 화면을 줄여 합성한 방송 영상, Recital 영상은 쓸 수 없는 것으로 봤다.

## 신규 채보

2026-09-10 뒤에 수록된 채보 19개에, 2026-08-27 수록인데 리포의 곡 목록(`prisma/data/music-catalog.json`)에 없는 `Somebody Stole My Gal` 4채보를 더해 23개다. 수록일과 노트 수는 BEMANIWiki 값이다. N · H · E 는 신곡 목록의 配信日, Real 은 nos 쪽의 新規追加日이다. RemyWiki Op.3 목록의 날짜는 闘牛士만 확인하지 못했고 나머지는 같다. 운영에는 신곡 일부와 새 Real 의 노트 수가 비어 있어, 콤보 대조는 이 표의 값으로 해야 한다.

| 곡                               | 난이도 | 레벨      | 수록일     | 노트 수 | 리포 곡 목록 | 운영 채보 | 영상(EXP Channel) |
| -------------------------------- | ------ | --------- | ---------- | ------- | ------------ | --------- | ----------------- |
| Somebody Stole My Gal            | Normal | 3         | 2026-08-27 | 163     | 곡 없음      | 없음      | 없음              |
| Somebody Stole My Gal            | Hard   | 6         | 2026-08-27 | 322     | 곡 없음      | 없음      | 없음              |
| Somebody Stole My Gal            | Expert | 9         | 2026-08-27 | 723     | 곡 없음      | 없음      | `JtHOztQ61s4`     |
| Somebody Stole My Gal            | Real   | ◆1 (10)   | 2026-08-27 | 832     | 곡 없음      | 없음      | `OsoJyeWFcAs`     |
| 月の光                           | Real   | ◆1 (11)   | 2026-09-24 | 634     | Real 없음    | 공개      |                   |
| 夢ハ夢ノママデ                   | Real   | ◆2 (12)   | 2026-10-08 | 1084    | Real 없음    | 공개      |                   |
| Timepiece phase II               | Real   | ◆3 (13)   | 2026-10-22 | 1590    | Real 없음    | 없음      | `jbOpM_8fH3U`     |
| グリーンリーフ症候群             | Normal | 4         | 2026-10-29 | 300     | 곡 없음      | 없음      | 없음              |
| グリーンリーフ症候群             | Hard   | 8         | 2026-10-29 | 511     | 곡 없음      | 없음      | 없음              |
| グリーンリーフ症候群             | Expert | 12        | 2026-10-29 | 1300    | 곡 없음      | 없음      | `Q2iyvTsiKVo`     |
| グリーンリーフ症候群             | Real   | ◆2 (12.5) | 2026-10-29 | 1532    | 곡 없음      | 없음      | `D9xm63HewtE`     |
| 小犬のワルツ                     | Real   | ◆2 (12.5) | 2026-11-11 | 1152    | Real 없음    | 없음      | `kHPnTGG8Gwk`     |
| Theme of Ricerca                 | Real   | ◆2 (12)   | 2026-11-26 | 1390    | Real 없음    | 없음      | `3w-Bu7U2Xj4`     |
| カルメン第一組曲よりアラゴネーズ | Normal | 4         | 2026-12-03 | 294     | 곡 없음      | 없음      | 없음              |
| カルメン第一組曲よりアラゴネーズ | Hard   | 7         | 2026-12-03 | 521     | 곡 없음      | 없음      | 없음              |
| カルメン第一組曲よりアラゴネーズ | Expert | 10        | 2026-12-03 | 1030    | 곡 없음      | 없음      | `P2M7coBG76M`     |
| カルメン第一組曲よりアラゴネーズ | Real   | ◆2 (12)   | 2026-12-03 | 1410    | 곡 없음      | 없음      | `fYVghAY4XvM`     |
| カルメン第一組曲より闘牛士       | Normal | 3         | 2026-12-10 | 318     | 곡 없음      | 없음      | 없음              |
| カルメン第一組曲より闘牛士       | Hard   | 6         | 2026-12-10 | 517     | 곡 없음      | 없음      | 없음              |
| カルメン第一組曲より闘牛士       | Expert | 11        | 2026-12-10 | 1198    | 곡 없음      | 없음      | `GYk3ONRF9EM`     |
| カルメン第一組曲より闘牛士       | Real   | ◆2 (12)   | 2026-12-10 | 1495    | 곡 없음      | 없음      | `nWg-_9Fk2Q4`     |
| Miroir Riorim                    | Real   | ◆2 (12.5) | 2026-12-17 | 1571    | Real 없음    | 없음      | `KFeGbbZt02w`     |
| ラ・カンパネラ                   | Real   | ◆2 (12.5) | 2026-12-24 | 1841    | Real 없음    | 없음      | 없음              |

- `3w-Bu7U2Xj4`(Theme of Ricerca Real)는 209초이고 55초 뒤 화면에 「Start」 가 보인다. 러너는 시작을 10.5초 이하로 잡으므로 시작 시각을 따로 확인해야 한다.
- `nWg-_9Fk2Q4`(闘牛士 Real) 설명의 Update Date 는 2026/12/03 이다. BEMANIWiki 는 12/10 이다.
- ラ・カンパネラ Real 은 일반 모드 영상이 없다. 추가일 2026-12-24 뒤에 올라온 것은 `IkWq1E7AWm4`(plum693, 결과 화면 「Recital Result」)와 `fpcRe1emyVc`(제목 リサイタル) 둘이고, 검색어 13개로 찾았다.
- 闘牛士 Expert `GYk3ONRF9EM` 은 55초 화면에서는 광고에 가렸고, 다른 EXP 영상과 채널 · 해상도가 같다.

## Recital 영상

plum693 은 2026년 Op.3 영상으로 Recital 플레이를 올린다. 후보 29개에서 「Elegant」 판정, 페달 표시, Recital 결과 화면, 곧은 사다리꼴 레인 가운데 하나 이상을 확인했다. `Tc0ZZL1Z45k` 하나는 레인 모양만 보고 판단했다. 제목에는 Recital 표시가 없으므로 다음 조사에서도 화면으로 걸러야 한다.

## 새 영상 있음 297

가군 240개는 전에 통과한 채널(EXP · Ukyo · kechizen)이거나 게임 화면 전체를 캡처한 영상이다. 나군 57개는 직접 캡처지만 아래쪽에 건반 카메라를 합성해, 러너의 화면 영역(`[0, 28, 1280, 593]`)이 맞는지 먼저 확인해야 한다. EXP 영상도 아래에 건반이 붙어 있지만 전에 통과한 배치다. 새 영상은 설명이나 결과 화면으로 곡과 난이도를 확인했다. 5개(ハテノサキ E, 初音ミクの消失 N, 調子の良い鍛冶屋 H, SHION E, Ping×Pong×Dash N)는 결과 화면이 안 잡혀 끝 콤보가 노트 수와 같은 것으로 확인했다. `871qdYQ7Ogc`(春の歌 Hard)만 난이도가 미확인이다.

### 가군 240

| 곡                                           | 난이도 | 레벨 | 영상 ID       | 채널                 |
| -------------------------------------------- | ------ | ---- | ------------- | -------------------- |
| Altale                                       | Normal | 5    | `P6AbEk3YzQs` | 김리듬               |
| Altale                                       | Hard   | 7    | `w9HHilsOEqI` | 김리듬               |
| ambages                                      | Normal | 6    | `oZ1j_Vy68d8` | 김리듬               |
| ambages                                      | Hard   | 9    | `1refrn2SL0o` | 김리듬               |
| Ater Regis                                   | Normal | 5    | `DqkNM1J2-7I` | 김리듬               |
| Ater Regis                                   | Hard   | 9    | `_cmo8zcGj5s` | 김리듬               |
| Barbara                                      | Expert | 12   | `fe56mSLztO4` | EXP Channel          |
| Barbara                                      | Real   | 2    | `fhBsVUbX8UQ` | EXP Channel          |
| Be a Hero!                                   | Normal | 5    | `DoUb5-EsZlA` | 김리듬               |
| Be a Hero!                                   | Hard   | 9    | `K2VJIcvavWM` | 김리듬               |
| Blind Justice ～Torn souls,Hurt Faiths～     | Hard   | 7    | `gDYWlHrO_wY` | XcheTO               |
| CandyPop★Showcase                            | Normal | 4    | `1HqzLEr6FhI` | 김리듬               |
| CandyPop★Showcase                            | Hard   | 7    | `4pNS6R2zRrc` | 김리듬               |
| CandyPop★Showcase                            | Expert | 10   | `NMm2Cb0fGHQ` | 김리듬               |
| CaptivAte ～浄化～                           | Normal | 5    | `RoCo2xr7pv8` | Ukyo☆                |
| CaptivAte ～浄化～                           | Hard   | 8    | `eB7IRj-MZ-k` | XcheTO               |
| Carezza                                      | Normal | 4    | `xbcRBO41q3w` | 김리듬               |
| Carezza                                      | Hard   | 10   | `bYAikhMUJmM` | 김리듬               |
| Catch Our Fire!                              | Hard   | 8    | `8MLLD0FQavM` | EXP Channel          |
| Claustra                                     | Normal | 4    | `JXfh7Pu3O2s` | 김리듬               |
| Claustra                                     | Hard   | 8    | `sFPDNASdk8I` | 김리듬               |
| concon ～live pf addition～                  | Normal | 4    | `6rclKuFhmYM` | 김리듬               |
| concon ～live pf addition～                  | Hard   | 7    | `VFhjxf6MWus` | 김리듬               |
| concon ～live pf addition～                  | Expert | 11   | `t7e-B7ER2Ts` | EXP Channel          |
| COSMIC SYMPHONY                              | Normal | 4    | `EaFVsVwVPbc` | EXP Channel          |
| COSMIC SYMPHONY                              | Hard   | 8    | `EaFVsVwVPbc` | EXP Channel          |
| Enigmatic Synchronization                    | Normal | 5    | `gqmBtbB09Ko` | 김리듬               |
| Enigmatic Synchronization                    | Hard   | 8    | `dGM2X0N41sY` | XcheTO               |
| Ensemble Forecast 3/28                       | Normal | 3    | `Tnk5H1ixWjE` | 김리듬               |
| Ensemble Forecast 3/28                       | Hard   | 7    | `nckARFpuLL8` | 김리듬               |
| Evans                                        | Normal | 6    | `7RBqCMAXPE0` | Ukyo☆                |
| fallen leaves                                | Normal | 5    | `8BZAHwev3FA` | 김리듬               |
| fallen leaves                                | Hard   | 8    | `5IgxR2IhARs` | 김리듬               |
| flee for free!!                              | Normal | 4    | `I06WEFavfUE` | 김리듬               |
| flee for free!!                              | Hard   | 6    | `8BiblwxAon0` | XcheTO               |
| FLOWER ～live pf addition～                  | Normal | 4    | `f7donmpeflE` | 김리듬               |
| FLOWER ～live pf addition～                  | Hard   | 7    | `H9C8l-HxwAw` | 김리듬               |
| Fly far bounce                               | Normal | 4    | `wW1aSYIgC7w` | Ukyo☆                |
| Fly far bounce                               | Hard   | 7    | `U7hYfTAaoLw` | 김리듬               |
| Frozen Ray -nostal mix-                      | Normal | 3    | `5k5C1oHxlbE` | 김리듬               |
| Frozen Ray -nostal mix-                      | Hard   | 6    | `oVyyWf0yrfI` | 김리듬               |
| Harmonia                                     | Normal | 5    | `0ggvUdN2kJI` | Ukyo☆                |
| Harmonia                                     | Hard   | 7    | `xMaEpyEWO1c` | 버무의 리듬세상      |
| Ha・lle・lu・jah                             | Hard   | 6    | `ZST4gIZS0ZM` | Shiratori            |
| Holy Snow                                    | Normal | 3    | `PREqYU2H82k` | 김리듬               |
| Holy Snow                                    | Hard   | 7    | `nhF1KeSX3k4` | 김리듬               |
| Hopes and Dreams / 夢と希望                  | Hard   | 6    | `b3IQXkTPC_A` | 音ゲー譜面集         |
| Je te veux                                   | Normal | 3    | `HP7SaLc5pnI` | 김리듬               |
| Je te veux                                   | Hard   | 6    | `G44FJCVX1gY` | 김리듬               |
| KOUYOU                                       | Hard   | 6    | `LmThlpqnL3Y` | 김리듬               |
| La fame di Adria                             | Normal | 4    | `CkChfacbYD4` | 김리듬               |
| La fame di Adria                             | Hard   | 8    | `ioR4J0tSZ4U` | 김리듬               |
| Last Twilight                                | Expert | 12   | `I2Bti5welIk` | 듀 뭐시기            |
| Lord=Crossight                               | Hard   | 8    | `hrJS6ttB02c` | Shiratori            |
| mint candy ☆ citrus drop                     | Normal | 3    | `EltzgL2BJrM` | 김리듬               |
| mint candy ☆ citrus drop                     | Hard   | 5    | `WUXFnpdyqug` | 김리듬               |
| mint candy ☆ citrus drop                     | Expert | 9    | `77bGkIl2NZw` | 김리듬               |
| Miroir Riorim                                | Normal | 5    | `eGrzsIc2Au0` | 김리듬               |
| Miroir Riorim                                | Hard   | 9    | `URufNarf_58` | IIDX FLOON           |
| Miroir Riorim                                | Real   | 2    | `KFeGbbZt02w` | EXP Channel          |
| Missing in the snow                          | Normal | 2    | `2nXIJjgP-84` | 김리듬               |
| Missing in the snow                          | Hard   | 6    | `VvAIm1wG1uQ` | kilcider             |
| MONOLITH                                     | Normal | 4    | `S-Hw89eYIFE` | 김리듬               |
| MONOLITH                                     | Hard   | 7    | `EwjCTBjWzlg` | 김리듬               |
| morning music                                | Normal | 4    | `_SxBJ-wWxxE` | Ukyo☆                |
| neu                                          | Normal | 5    | `sSY_ZEiBMlQ` | 김리듬               |
| neu                                          | Hard   | 7    | `FkdqB8fV_Gs` | 김리듬               |
| Noah's song of collapse                      | Normal | 4    | `HbHfvTmqASQ` | 김리듬               |
| Noah's song of collapse                      | Hard   | 8    | `yxnWKxe_jdc` | 김리듬               |
| nostos                                       | Hard   | 8    | `CsQ0wAfV058` | XcheTO               |
| Pee-wee Boogie                               | Normal | 5    | `acGjKRqPKEo` | 김리듬               |
| Pee-wee Boogie                               | Hard   | 8    | `X3ID_2MSS70` | 김리듬               |
| PF flowing                                   | Normal | 4    | `fqXiBpFRI1E` | 김리듬               |
| PF flowing                                   | Hard   | 8    | `MXwYIL-rCN0` | 김리듬               |
| phantasmagoria                               | Normal | 5    | `Kc7ejHl_u-o` | 김리듬               |
| phantasmagoria                               | Hard   | 8    | `Ztlp7I0kB5g` | IIDX FLOON           |
| Pink Rose                                    | Normal | 4    | `bHCc1nBBBek` | 김리듬               |
| Pink Rose                                    | Hard   | 7    | `4I2QIzmwQUA` | K.H. Min (Min-Gang)  |
| PLEASURE STREAM                              | Hard   | 8    | `wEiC8Ev_QLk` | 김리듬               |
| Replica                                      | Hard   | 7    | `oz-Iz0Mngmk` | K.H. Min (Min-Gang)  |
| Ride on the Light                            | Hard   | 6    | `5qLDc-ADlP0` | 김리듬               |
| ROOM                                         | Normal | 3    | `rTjt2-tNXxw` | EXP Channel          |
| ROOM                                         | Hard   | 6    | `rTjt2-tNXxw` | EXP Channel          |
| Sakura Sunrise                               | Normal | 5    | `UrUmhriSPh0` | 김리듬               |
| say...but in vain                            | Normal | 4    | `JW5H5lXyoFw` | kilcider             |
| say...but in vain                            | Hard   | 8    | `p13xTAPjAjY` | kilcider             |
| She Is On The Lemon Tree                     | Normal | 3    | `pNwB8l_6Mqk` | 김리듬               |
| She Is On The Lemon Tree                     | Hard   | 5    | `idS2YT_U9Bg` | 김리듬               |
| Somebody Stole My Gal                        | Expert | 9    | `JtHOztQ61s4` | EXP Channel          |
| Somebody Stole My Gal                        | Real   | 1    | `OsoJyeWFcAs` | EXP Channel          |
| Starlight Fantasia                           | Normal | 5    | `fFO3vcpYsNU` | 김리듬               |
| Starlight Fantasia                           | Hard   | 7    | `byTqv--q_xA` | GM-JAYO ?! (GM-JAYO) |
| Surf on the Light                            | Normal | 4    | `-kaaIISA4j0` | 김리듬               |
| Surf on the Light                            | Hard   | 7    | `u9catvybD7k` | 김리듬               |
| tears proof masquerade                       | Normal | 5    | `6bhmUr-nhKY` | NU Game Archives     |
| tears proof masquerade                       | Hard   | 8    | `NK3fqAnvZF8` | kilcider             |
| The Entertainer                              | Normal | 4    | `c0k6xVLWAGQ` | 김리듬               |
| The Entertainer                              | Hard   | 6    | `on2glEC6VPc` | 김리듬               |
| The Least 100sec                             | Normal | 3    | `H-_Pc9--wyo` | 김리듬               |
| The Least 100sec                             | Hard   | 7    | `rn2q9wx9RoU` | 김리듬               |
| Theme of Ricerca                             | Normal | 5    | `3qRPUOGE_hs` | 김리듬               |
| Theme of Ricerca                             | Hard   | 7    | `gG6dEW7mpR4` | XcheTO               |
| Theme of Ricerca                             | Real   | 2    | `3w-Bu7U2Xj4` | EXP Channel          |
| Timepiece phase II                           | Hard   | 8    | `kgZ70qpskcw` | XcheTO               |
| Timepiece phase II                           | Real   | 3    | `jbOpM_8fH3U` | EXP Channel          |
| Towards the TOWER                            | Normal | 3    | `mKrAdHbufJ4` | 김리듬               |
| Towards the TOWER                            | Hard   | 7    | `wZD-9ldvDas` | 김리듬               |
| Twinkle Wonderland                           | Normal | 5    | `9xdzQZTVmeI` | Ukyo☆                |
| Twinkle Wonderland                           | Hard   | 7    | `yJTYssaxTG4` | 김리듬               |
| Ubertreffen                                  | Expert | 12   | `W4ciA0HzreU` | EXP Channel          |
| Urban Life                                   | Normal | 4    | `30xFKdTv5bQ` | Ukyo☆                |
| VALLIS-NERIA (BEMANI SYMPHONY NOSTALGIA mix) | Expert | 11   | `isWTd1uqkb0` | 音ゲー譜面集         |
| Votum Stellarum                              | Hard   | 8    | `shyBWqgLn7A` | 김리듬               |
| Windy Fairy                                  | Normal | 4    | `aM8LcgiAX0s` | 김리듬               |
| Windy Fairy                                  | Hard   | 8    | `weRVDY6NTDE` | 김리듬               |
| zeeros                                       | Normal | 5    | `yFFeoiRGEsg` | 김리듬               |
| zeeros                                       | Hard   | 9    | `eEWUBUFwxEM` | IIDX FLOON           |
| おもちゃの兵隊の行進                         | Normal | 3    | `XdvjQNQh7uw` | 김리듬               |
| おもちゃの兵隊の行進                         | Hard   | 5    | `ck51NBvZoRM` | 김리듬               |
| くるみ割り人形よりトレパック                 | Normal | 3    | `xvuId0uR2vU` | 김리듬               |
| くるみ割り人形よりトレパック                 | Hard   | 7    | `mWwI1DHWKF0` | 김리듬               |
| くるみ割り人形より小序曲                     | Normal | 3    | `UzMNyaXcOMg` | 김리듬               |
| くるみ割り人形より小序曲                     | Hard   | 7    | `6S6FF183uqQ` | 김리듬               |
| くるみ割り人形より行進曲                     | Normal | 3    | `d7iPAHmqAac` | 김리듬               |
| くるみ割り人形より行進曲                     | Hard   | 7    | `unOPZgdYPxM` | 김리듬               |
| だんだん早くなる -arranged by 事務員G-       | Normal | 3    | `9PSp7iKz9zM` | 김리듬               |
| だんだん早くなる -arranged by 事務員G-       | Hard   | 6    | `syjq33w1G7s` | 김리듬               |
| とこにゃつ☆トロピカル                        | Hard   | 7    | `Y4m26MWj0UI` | 김리듬               |
| はなまるぴっぴはよいこだけ                   | Normal | 2    | `ULCKHLeFKu0` | 김리듬               |
| はなまるぴっぴはよいこだけ                   | Hard   | 6    | `xfEatu9yZfg` | 김리듬               |
| アルストロメリア                             | Normal | 5    | `bKOWirX-vPA` | 버무의 리듬세상      |
| ウミユリ海底譚                               | Normal | 2    | `t8apvCAUUXc` | 김리듬               |
| ウミユリ海底譚                               | Hard   | 6    | `4yDigcpBJ_E` | 김리듬               |
| エイリアンエイリアン                         | Normal | 2    | `gz1o2HYP5Qg` | 김리듬               |
| エイリアンエイリアン                         | Hard   | 7    | `bXOo_fbuj3o` | 김리듬               |
| カルメン第一組曲よりアラゴネーズ             | Expert | 10   | `P2M7coBG76M` | EXP Channel          |
| カルメン第一組曲よりアラゴネーズ             | Real   | 2    | `fYVghAY4XvM` | EXP Channel          |
| カルメン第一組曲より闘牛士                   | Expert | 11   | `GYk3ONRF9EM` | EXP Channel          |
| カルメン第一組曲より闘牛士                   | Real   | 2    | `nWg-_9Fk2Q4` | EXP Channel          |
| クシコス・ポスト                             | Normal | 3    | `mmdVSr1-jrg` | 김리듬               |
| クシコス・ポスト                             | Hard   | 7    | `OzLjVE_2pCw` | 김리듬               |
| グリーンリーフ症候群                         | Expert | 12   | `Q2iyvTsiKVo` | EXP Channel          |
| グリーンリーフ症候群                         | Real   | 2    | `D9xm63HewtE` | EXP Channel          |
| コルドバの女                                 | Normal | 4    | `6Jd-571IciA` | 김리듬               |
| コルドバの女                                 | Hard   | 8    | `11SZGlrNx3A` | 김리듬               |
| シュレーディンガーの猫                       | Hard   | 8    | `tYrJ0hi4fZc` | 音ゲー譜面集         |
| セツナトリップ                               | Hard   | 8    | `bc3RQ28_Hpg` | Shiratori            |
| チョコレートスマイル                         | Normal | 2    | `4-COthoZqXw` | 김리듬               |
| チョコレートスマイル                         | Hard   | 6    | `jH9J5jHAesA` | Shiratori            |
| トリノコシティ -arranged by 事務員G-         | Normal | 3    | `0ciH5Dv44jg` | 김리듬               |
| トリノコシティ -arranged by 事務員G-         | Hard   | 5    | `9xFgPjYzIkE` | 김리듬               |
| トロイメライ                                 | Normal | 3    | `Dtoquqn6fyg` | 김리듬               |
| トロイメライ                                 | Hard   | 4    | `3dnWEH8-0B0` | 김리듬               |
| ナイト・オブ・ナイツ                         | Normal | 4    | `Cy1LHNd58Ws` | Ukyo☆                |
| ナイト・オブ・ナイツ                         | Hard   | 9    | `txMbu61lod0` | 김리듬               |
| ネイティブフェイス                           | Hard   | 8    | `UGN6FRE3Jj4` | 김리듬               |
| ハッピーシンセサイザ                         | Normal | 2    | `HPZetIBCGo4` | 김리듬               |
| ハッピーシンセサイザ                         | Hard   | 7    | `wI1OwOzObk8` | 김리듬               |
| バラード第1番                                | Normal | 4    | `bBeELn6envo` | 김리듬               |
| バラード第1番                                | Hard   | 7    | `sKqNjqGh3Hw` | 김리듬               |
| ピアノソナタ「悲愴」第２楽章                 | Normal | 2    | `NWFspKvRy-M` | 김리듬               |
| ピアノソナタ「悲愴」第２楽章                 | Hard   | 6    | `bAYt3jZz2sE` | 김리듬               |
| メヌエット(N 89 쪽)                          | Hard   | 3    | `rEnbVUCOo84` | 김리듬               |
| ユメイロムスビ                               | Normal | 5    | `chbkH1VdLok` | 김리듬               |
| ユメイロムスビ                               | Hard   | 8    | `gxMtjIAkkHY` | 김리듬               |
| ラデツキー行進曲                             | Normal | 4    | `IcqlW_DU_k0` | 김리듬               |
| ラデツキー行進曲                             | Hard   | 7    | `SItDPE1wOSc` | 김리듬               |
| ラブキラ☆スプラッシュ                        | Normal | 3    | `tnyM7OF7l1s` | EXP Channel          |
| ラブキラ☆スプラッシュ                        | Hard   | 7    | `tnyM7OF7l1s` | EXP Channel          |
| ラ・カンパネラ                               | Hard   | 8    | `NbP2v1Qj-Iw` | kilcider             |
| ルミナスデイズ                               | Normal | 3    | `b3aAqSsWN4o` | 김리듬               |
| ルミナスデイズ                               | Hard   | 5    | `kSK06QHy-rM` | Shiratori            |
| ロストワンの号哭                             | Normal | 3    | `zaY2Z0lWAv4` | 김리듬               |
| ロストワンの号哭                             | Hard   | 8    | `lPCeLiWot2k` | 김리듬               |
| 主よ、人の望みの喜びよ                       | Hard   | 6    | `Z4qqjA7auq4` | tei@YMD              |
| 亡き王女の為のセプテット                     | Normal | 2    | `IfiFsSMGgT0` | 김리듬               |
| 亡き王女の為のセプテット                     | Hard   | 8    | `ZkaH8QJRoQI` | 김리듬               |
| 交響曲第9番第4楽章"歓喜の歌"                 | Normal | 3    | `mBJpxQOSFhM` | 音ゲージェリー       |
| 僕の飛行機                                   | Normal | 2    | `rSOlOA56swE` | 김리듬               |
| 僕の飛行機                                   | Hard   | 5    | `wneK_7-c7nw` | 김리듬               |
| 千年ノ理                                     | Normal | 3    | `4z0bbiBg4WQ` | 김리듬               |
| 千年ノ理                                     | Hard   | 8    | `Ap_BIOb_55Y` | 김리듬               |
| 千年ノ理                                     | Expert | 12   | `_QdOU4KwNiM` | 김리듬               |
| 千本桜                                       | Normal | 4    | `QzlUPhhPaQ8` | Ukyo☆                |
| 向日葵サンセット                             | Hard   | 7    | `mliHWivNml4` | Shiratori            |
| 君氏危うくも近うよれ                         | Hard   | 7    | `kzBbWZ_XapU` | 김리듬               |
| 夕焼け猫とブリキのロボット                   | Normal | 3    | `xTrm6MHUN68` | 김리듬               |
| 夕焼け猫とブリキのロボット                   | Hard   | 5    | `BFySiSfIOV0` | 김리듬               |
| 多極性ニューロンの崩壊による人間の末路       | Normal | 3    | `iRpKI-kavGA` | EXP Channel          |
| 多極性ニューロンの崩壊による人間の末路       | Hard   | 7    | `iRpKI-kavGA` | EXP Channel          |
| 夜想曲（ノクターン）第２番                   | Normal | 2    | `gWLr9eBDYBE` | 김리듬               |
| 夜想曲（ノクターン）第２番                   | Hard   | 6    | `klZiWZ1gjKc` | 김리듬               |
| 夢ハ夢ノママデ                               | Normal | 4    | `dMCc9ulGs3o` | 김리듬               |
| 夢ハ夢ノママデ                               | Hard   | 8    | `d5OwHfZwbcE` | 김리듬               |
| 天ノ弱                                       | Normal | 3    | `HDJGZMwPK4Y` | 김리듬               |
| 天ノ弱                                       | Hard   | 7    | `-P_-1kYAr5s` | 김리듬               |
| 妖隠し -あやかしかくし-                      | Normal | 3    | `HIdSeN1FA3E` | 김리듬               |
| 妖隠し -あやかしかくし-                      | Hard   | 7    | `3u6cLLklsIY` | 김리듬               |
| 小犬のワルツ                                 | Hard   | 9    | `L61t9rPQTtU` | kilcider             |
| 小犬のワルツ                                 | Real   | 2    | `kHPnTGG8Gwk` | EXP Channel          |
| 幽雅に咲かせ、墨染の桜 ～ Border of Life     | Normal | 5    | `4a3CLC_Z4k0` | 김리듬               |
| 幽雅に咲かせ、墨染の桜 ～ Border of Life     | Hard   | 8    | `AmOCfHHNoRA` | 김리듬               |
| 形無き旋律                                   | Normal | 5    | `D1o4j3-8Eio` | Ukyo☆                |
| 形無き旋律                                   | Hard   | 7    | `m_WATWWTFGE` | 김리듬               |
| 待チ人ハ来ズ。                               | Normal | 3    | `kF-4NqDpaQs` | Ukyo☆                |
| 御伽噺に幕切れを                             | Normal | 4    | `_HfYB0GTWEw` | EXP Channel          |
| 御伽噺に幕切れを                             | Hard   | 7    | `_HfYB0GTWEw` | EXP Channel          |
| 愛、遠く                                     | Expert | 10   | `0VrVXW3rx2g` | XcheTO               |
| 愛の夢                                       | Normal | 4    | `qYVpTPSGXRo` | 김리듬               |
| 愛の夢                                       | Hard   | 7    | `qifxVFkdYd4` | 김리듬               |
| 愛の夢                                       | Expert | 10   | `WNnMmEX7y9Y` | 김리듬               |
| 愛の挨拶                                     | Normal | 2    | `m2Q3EMF4oRk` | 김리듬               |
| 愛の挨拶                                     | Hard   | 5    | `0_huVTWNODo` | 김리듬               |
| 愛の挨拶                                     | Expert | 7    | `ksxpII6xTQI` | kilcider             |
| 春の歌                                       | Hard   | 4    | `871qdYQ7Ogc` | XcheTO               |
| 月の光                                       | Normal | 5    | `MoawLUJOawM` | 김리듬               |
| 月の光                                       | Hard   | 6    | `KdwukavKe-0` | kilcider             |
| 木枯らしのエチュード                         | Normal | 4    | `xuyT_VHUegw` | 김리듬               |
| 木枯らしのエチュード                         | Hard   | 8    | `UF5FMOFmCcQ` | 김리듬               |
| 氷上の激情                                   | Hard   | 6    | `8iM_HyB_3Zw` | 音ゲージェリー       |
| 神々が恋した幻想郷                           | Normal | 3    | `cq7mnsBTD4Y` | 김리듬               |
| 神々が恋した幻想郷                           | Hard   | 7    | `2pdYLLRc_bQ` | 김리듬               |
| 神々が恋した幻想郷                           | Expert | 10   | `5yiUqFV78sM` | 김리듬               |
| 結婚行進曲                                   | Normal | 2    | `MkW2ZkIbDuk` | kilcider             |
| 結婚行進曲                                   | Hard   | 6    | `3Vt8qWmpVlc` | kilcider             |
| 綠の風                                       | Normal | 2    | `uTQ6vJZ3tJw` | Ukyo☆                |
| 羊皮紙の上の銀河                             | Normal | 4    | `qKn91UTe9i4` | Ukyo☆                |
| 至上のラトゥーリア                           | Hard   | 7    | `U0bT1Mayki4` | EXP Channel          |
| 花のやくそく                                 | Hard   | 5    | `1t5ztpw-ieA` | Shiratori            |
| 逆さま(ハート)シンデレラパレード             | Normal | 3    | `iq0KLJ2dsNI` | EXP Channel          |
| 逆さま(ハート)シンデレラパレード             | Hard   | 6    | `iq0KLJ2dsNI` | EXP Channel          |
| 逆さま(ハート)シンデレラパレード             | Expert | 10   | `D7566uF0NXE` | EXP Channel          |
| 遠い世界の時と空                             | Normal | 4    | `1f0jcapaQgA` | 김리듬               |
| 遠い世界の時と空                             | Hard   | 7    | `iJj4QgmREWM` | 김리듬               |
| 隅田川夏恋歌                                 | Hard   | 8    | `q3SoiXR1YNU` | 김리듬               |
| 音楽                                         | Expert | 12   | `0AJzCqwdsao` | EXP Channel          |
| 音楽                                         | Real   | 3    | `kLLiU3lDAPg` | EXP Channel          |
| 風の丘の東                                   | Hard   | 7    | `9IEThbJPZ3s` | 이경주               |
| 飽和世界                                     | Normal | 3    | `8ltUGPWOzLg` | 김리듬               |
| 飽和世界                                     | Hard   | 6    | `wwNZ6y8rWaU` | XcheTO               |

### 나군 57

| 곡                                                     | 난이도 | 레벨 | 영상 ID       | 채널                     |
| ------------------------------------------------------ | ------ | ---- | ------------- | ------------------------ |
| Awakening Wings(NOSTALGIA Style)                       | Expert | 10   | `pb7cQO2C518` | 태왕식객                 |
| Be a Hero!                                             | Expert | 12   | `hbLVz4z9rgM` | QuasarSW                 |
| Colorful Cookie (BEMANI SYMPHONY NOSTALGIA mix)        | Expert | 10   | `KqCzEcgTgHA` | 태왕식객                 |
| Danza Pantera                                          | Hard   | 8    | `iL9AZ6qTzeQ` | HeugDraco (흑용)         |
| Element of SPADA                                       | Normal | 2    | `cFb_ZnxIZWY` | 태왕식객                 |
| Fortuna ～フォルトゥーナ～                             | Normal | 2    | `ab1sitUYXmA` | 태왕식객                 |
| Just Be Friends                                        | Expert | 9    | `CAV6bOYPuKg` | Espresso 리게이          |
| KETER                                                  | Hard   | 7    | `_0XVZTaEm6E` | HeugDraco (흑용)         |
| Lachryma《Re:Queen’M》 (BEMANI SYMPHONY NOSTALGIA mix) | Hard   | 8    | `w9cGAkPqL0Y` | よしださんの日常         |
| mariposa                                               | Expert | 11   | `WkLVH2TocII` | 태왕식객                 |
| Miroir Riorim                                          | Expert | 12   | `GuN1tijpbGk` | Espresso 리게이          |
| neko fun jitter                                        | Expert | 8    | `jr9TpxJb-NA` | よしださんの日常         |
| neu\*                                                  | Expert | 12   | `DuHzYh2Sz0A` | QuasarSW                 |
| perditus†paradisus (BEMANI SYMPHONY NOSTALGIA mix)     | Expert | 12   | `ska-DHKF0vA` | AqualiaGlory             |
| Ping×Pong×Dash                                         | Normal | 3    | `o4cBLAdmBmg` | 🐏ELYSYST (Wooly Ent.)🐑 |
| Ping×Pong×Dash                                         | Expert | 8    | `LWWJKBUG7tc` | 🐏ELYSYST (Wooly Ent.)🐑 |
| SHION                                                  | Expert | 10   | `bDnGIcVrFEs` | 🐏ELYSYST (Wooly Ent.)🐑 |
| WONDERLAND                                             | Expert | 9    | `sr9iFTvKIX0` | 태왕식객                 |
| きらきら星変奏曲                                       | Expert | 11   | `4he7fkCq6XE` | 夜轮_Nightwheel          |
| くるみ割り人形より花のワルツ                           | Normal | 2    | `-nY2NlK4WBQ` | 태왕식객                 |
| すなおな心                                             | Normal | 2    | `UJNKhIBpdec` | 태왕식객                 |
| めうめうぺったんたん！！                               | Hard   | 7    | `UYnmOhljFkU` | 태왕식객                 |
| アイネ・クライネ・ナハトムジク第1楽章                  | Normal | 2    | `46hSyntbsIc` | 태왕식객                 |
| アラベスク第1番                                        | Normal | 6    | `kOkqZX7Rpqo` | HeugDraco (흑용)         |
| アルルの女第二組曲よりメヌエット                       | Expert | 8    | `6jps8tpPNGc` | **nostalgia**            |
| アヴェ・マリア                                         | Normal | 2    | `Ndtc97Zu0fE` | 태왕식객                 |
| アヴェ・マリア                                         | Hard   | 6    | `U0K25jQM4ps` | 태왕식객                 |
| アーカーシャの碑文                                     | Normal | 2    | `c2zMt_8-8JY` | 태왕식객                 |
| エチュード Op.10-1                                     | Hard   | 7    | `PAVC0GT59kE` | 태왕식객                 |
| エチュード Op.10-4                                     | Normal | 5    | `Gyr5Ng8lasA` | HeugDraco (흑용)         |
| ガボット                                               | Expert | 9    | `6Fbj8LlZnEU` | **nostalgia**            |
| ジャンキーナイトタウンオーケストラ                     | Expert | 11   | `jThZD4G_5qE` | **nostalgia**            |
| ソナチネ Op.36－1                                      | Expert | 8    | `KIelXOPm0aU` | 태왕식객                 |
| ネイティブフェイス                                     | Normal | 2    | `ZD_-pYkuhWQ` | 태왕식객                 |
| ハテノサキ                                             | Expert | 10   | `raCdYZ_hacQ` | AqualiaGlory             |
| パイナップル・ラグ                                     | Normal | 2    | `tRKLTwmpkOI` | 태왕식객                 |
| パイナップル・ラグ                                     | Expert | 9    | `gbqnlYEKWV0` | 태왕식객                 |
| パヴァーヌ                                             | Hard   | 5    | `WUGUqP6i1Ec` | 태왕식객                 |
| ピアノソナタ「月光」第１楽章                           | Normal | 2    | `pStiVBpJVjU` | 태왕식객                 |
| ピアノソナタ「月光」第３楽章                           | Hard   | 9    | `5wym4yGZfQ0` | HeugDraco (흑용)         |
| ピアノソナタ「熱情」第３楽章                           | Hard   | 8    | `DdbP2YyZODA` | HeugDraco (흑용)         |
| メイプルリーフ・ラグ                                   | Expert | 10   | `FjXpW4fA8oE` | 태왕식객                 |
| ラグトレイン                                           | Expert | 9    | `Uhega7X9Tpg` | 태왕식객                 |
| ワルツ第14番                                           | Hard   | 8    | `MAvCXNzMv7w` | HeugDraco (흑용)         |
| 乙女の祈り                                             | Normal | 2    | `NFIdLJWa6fI` | 태왕식객                 |
| 交響詩「悪魔の誕生」                                   | Hard   | 11   | `sMWqiR9MsB8` | AqualiaGlory             |
| 人形の夢と目覚め                                       | Normal | 2    | `DOql_FhksWA` | 태왕식객                 |
| 初音ミクの消失                                         | Normal | 2    | `QFQ0FB-uXBA` | 태왕식객                 |
| 天ノ弱                                                 | Expert | 10   | `48bl3HoeOwo` | Espresso 리게이          |
| 天使の追放                                             | Hard   | 11   | `7DX-CdIU6hA` | AqualiaGlory             |
| 幻想即興曲                                             | Hard   | 9    | `q99VhJ7s0-A` | HeugDraco (흑용)         |
| 琥珀の夢                                               | Expert | 9    | `kK1zSrVUyNc` | 태왕식객                 |
| 調子の良い鍛冶屋                                       | Hard   | 6    | `zuHSyDruUAs` | 태왕식객                 |
| 踊るあやつり人形                                       | Hard   | 6    | `ZXGyyRl2my8` | 태왕식객                 |
| 零と弌の鍵の唄                                         | Expert | 12   | `yqvrgbgkNFU` | **nostalgia**            |
| 革命                                                   | Normal | 6    | `EY456uzFiS8` | HeugDraco (흑용)         |
| 黒緋の白鳥座                                           | Hard   | 7    | `d4a3BEuRC1o` | HeugDraco (흑용)         |

## 추출 대기 목록

`~/noslog-vid2bmap/new_queue_20261231.tsv` 에 290채보(영상 284개)를 넣었다. Normal 114 · Hard 130 · Expert 40 · Real 6 이다. 처음 101줄 뒤에, 채널 목록을 20개 더 보고 제목의 줄임 표기와 난이도 없는 제목까지 열어 189줄을 더했다. 새 영상 있음에서 빠진 7개는 오늘 추출돼 결과 zip 이 생긴 6개(Somebody Stole My Gal E · R, グリーンリーフ症候群 E · R, Timepiece phase II R, 小犬のワルツ R)와 난이도가 미확인인 春の歌 Hard 다.

- 「화면 영역 조정 필요」 라고 적은 줄은 72개다. 이 가운데 EXP Channel 15줄은 전에 통과한 EXP 영상과 같은 배치(위에 게임 화면, 아래에 건반)라 기본 영역으로 될 것으로 보인다. 목록의 줄은 고치지 않았고 실제로 돌려 보지도 않았다.
- phantasmagoria H, 結婚行進曲 H, Lachryma H 는 결과 화면 뒤가 길어 끝 시각을 따로 확인해야 한다.
- ルミナスデイズ Hard 는 영상 설명이 레벨 6 이고 지금은 5 라 콤보를 꼭 대조한다.
- 김리듬 영상에는 `[repair ver.]` 라고 적힌 것이 있고 화면은 다른 영상과 같았다. 같은 채널의 「P+運指」 영상(Rapunzel)은 실기를 카메라로 찍은 것이라 넣지 않았다.
- 대기 목록에서 김리듬 채널이 150줄이다. 이 채널은 전에 뽑아 본 적이 없어 러너에서 통과하는지는 확인하지 못했다. 몇 개를 먼저 돌려 보는 것이 안전하다.

제목이 같은 두 곡이 있어(トルコ行進曲, メヌエット) 처음 분류를 고쳤다. `az3zSn0HRN8`, `UP0Q9P9LIPY`, `wZRHCWvt0X4` 는 각각 노트 수가 적은 쪽 곡의 영상이다.

## FORTE 줄의 다른 버전 영상

FORTE 화면은 타격 효과가 노트를 가려 추출 불통과가 많아, FORTE 로 넣은 197줄의 같은 곡과 난이도를 다른 버전에서 다시 찾았다. 111곡을 「ノスタルジア Op.3 곡명」 으로 20건씩 검색하고, 앞서 모은 채널 목록과 합쳐 결과 화면을 열어 확인했다. 9채보를 대기 목록 뒤에 더해 299줄이 됐고 188채보는 찾지 못했다.

| 버전     | 더한 수 | 채보                                                                                                                           |
| -------- | ------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Op.3     | 7       | 千年ノ理 E · 愛の挨拶 E · Pink Rose N · FLOWER ～live pf addition～ H · 亡き王女の為のセプテット N · 小犬のワルツ H · Altale H |
| Op.2     | 2       | CandyPop★Showcase E · Carezza H                                                                                                |
| EXP 합성 | 0       |                                                                                                                                |

- 7줄은 아래에 건반 화면이 붙은 합성이라 화면 영역을 조정해야 한다. 亡き王女の為のセプテット N 은 결과 화면이 없어 끝 콤보 151 로 확인했다. 愛の挨拶 E 는 FORTE 영상이 이미 통과했다.
- 제목에 난이도가 있어도 믿을 수 없다. `G0avK5V5v2c` 는 제목이 小犬のワルツ Hard 인데 결과 화면은 Normal 이다.
- 난이도를 확인하지 못해 뺀 것: `uZVWJgne_5Q`(月の光 Hard Op.3, 결과 화면 없음). 버전 화면이 없어 뺀 것: `3xuQInSb2uw`(コルドバの女 Normal, 끝 콤보 255 는 맞음).
- BokSu235 의 Op.3 합성 영상은 결과 화면이 Recital 이거나 카메라 촬영이라 뺐다. 김리듬과 HIKARI 의 결과 화면은 FORTE 였다.
- 레벨이 바뀐 곡 둘을 봤다. 月の光 Hard 는 FORTE 화면이 5 이고 지금은 6, ルミナスデイズ Hard 는 FORTE 화면이 6 이고 지금은 5 다. 노트 수는 둘 다 같고, 배치가 바뀌었는지는 확인하지 못했다. 다른 곡의 레벨은 하나씩 대조하지 않았다.

## 결과 zip 이미 있음 61

61채보를 변환 노트 수로 다시 나누면 맞는 것 6, 안 맞는 것 55 다. 값은 `out/check/report.tsv`(2026-11-11)의 판정 수다.

zip 의 콤보 끝값이 운영 노트 수와 같다는 것은 영상이 그 채보라는 뜻이고, 변환한 노트 수까지 맞다는 뜻은 아니다.

맞는데 공개되지 않은 6:

- BPM 범위 때문에 공개 SQL 에서 뺀 것 3: 前奏曲 Op.3-2 「鐘」 E · 樅の木 R · 終曲・改「三儀の凱奏」 R
- 공개 SQL(또는 미리보기)에는 있는데 운영에는 없는 것 3: Dream of You R · Un Happy Heart R · 少年と少女のためのラプソディア H. 少年と少女のためのラプソディア H 는 11-08 에 보류한 것이고, 나머지 둘의 이유는 확인하지 못했다.

안 맞는 55:

- 난이도 이름이 바뀌어 저장된 것 3: Empathetic N · Empathetic H · Lisa-RICCIA (BEMANI SYMPHONY NOSTALGIA mix) E. Empathetic 의 변환 노트 수는 N 239 · H 554 로 기준보다 3 · 7 적고, Lisa-RICCIA 는 0 이다.
- 나머지 52: 24の前奏曲より｢雨だれ｣ E · Barbara H · Battle Against a True Hero / 本物のヒーローとの戦い H · Carezza E · chaplet N · I N · I H · Marigold (Jazzy Hip-Hop Remix) E · PLEASURE STREAM N · Preserved Valkyria H · say...but in vain R · TRUTH behind U E · voltississimo(NOSTALGIA Style) E · Votum Stellarum E · イマココ！この瞬間 H · インベンション第13番 E · インベンション第4番 E · ヴォカリーズ H · エリーゼのために E · かぞへうたヴァリエーシォン R · コキュトス E · ここからよろしく大作戦143 E · サムイウワサ E · サヨナラ・ヘヴン H · トルコ行進曲(ベートーヴェン) N · なまいきプリンセス E · ネリと琥珀糖 E · パーフェクトイーター H · ピアノ協奏曲第1番“蠍火” H · ロストワンの号哭 E · ワルツ第17番 ト短調”大犬のワルツ” H · 乙女繚乱 舞い咲き誇れ E · 亡き王女のためのパヴァーヌ E · 変わりゆく時間とノスタルジアと H · 天泣 H · 形無き旋律 E · 情操ディストピア E · 打打打打打打打打打打 H · 打打打打打打打打打打 E · 最小三倍完全数(NOSTALGIA Style) E · 残日の聲 E · 水上の音楽よりホーンパイプ E · 琥珀のくちづけ ～まり花＆一舞 duet edition～ R · 神話に芽吹く H · 終曲・改「三儀の凱奏」 H · 見知らぬ国と人々について E · 野ばら E · 野ばら R · 防人恋歌 H · 零と弌の鍵の唄 H · 魔王 H · 打打打打打打打打打打 N. 이 가운데 打打打打打打打打打打 N(315 대 323)은 손으로 고친 `bulk_publish_20261114a.sql` 이 있고 실행되지 않은 상태와 맞는다.

## 전에 실패한 영상뿐 21

| 곡                                          | 난이도 | 영상 ID                     | 이유                           |
| ------------------------------------------- | ------ | --------------------------- | ------------------------------ |
| Celsus                                      | Expert | `rWGZ-0QL32g`               | zip 콤보 1188, 노트 1198       |
| Eine Haube ～聖地の果てにあるもの～         | Expert | `yrKz7-elFOY`               | zip 콤보 852, 노트 1028        |
| Groovin' Keys                               | Hard   | `FD-utblYfkk`               | 추출 중 오류 종료              |
| KETER                                       | Normal | `vZa80HlXZVQ`               | 추출 중 오류 종료              |
| Last Twilight                               | Hard   | `NrMujagBRpc`               | 추출 중 오류 종료              |
| Lisa-RICCIA (BEMANI SYMPHONY NOSTALGIA mix) | Hard   | `oHFL_IQCCVw`               | zip 콤보 1368, 노트 728        |
| Lord=Crossight                              | Real   | `nUvVQREBBUk`               | zip 콤보 805, 노트 1536        |
| n番目の女                                   | Hard   | `fZCKdEFU8Ow`               | zip 콤보를 못 읽음             |
| SUPER SUMMER SALE                           | Expert | `uez-lHaIobY`               | zip 콤보 501, 노트 1014        |
| THE WORLD REVOLVING                         | Hard   | `o1AP60uXiEU`               | zip 콤보 733, 노트 860         |
| Urban Life                                  | Hard   | `_8CAmOmEdlg`               | zip 콤보를 못 읽음             |
| Voca Nostalgia                              | Hard   | `gcbR-hcdVBg`               | 추출 중 오류 종료              |
| なつやすみのぼうけん                        | Expert | `lOS6HVLI8MU`               | zip 콤보 1076, 노트 1208       |
| 凛として咲く花の如く ～ひなビタ♪ edition～  | Normal | `q4KFWc46oTs`               | 추출 중 오류 종료              |
| 凛として咲く花の如く ～ひなビタ♪ edition～  | Hard   | `q4KFWc46oTs`               | 추출 중 오류 종료              |
| 夢想                                        | Expert | `V0GsxE0r6mo`               | zip 콤보 116, 노트 619         |
| 女神の微睡                                  | Real   | `hFxMeODh3SA` `ow1v4LVLu4c` | zip 콤보 621 · 1891, 노트 2133 |
| 待チ人ハ来ズ。                              | Hard   | `EAYwvjri9co`               | zip 콤보를 못 읽음             |
| 朧                                          | Hard   | `x_Wbgy1lwo0`               | zip 콤보 399, 노트 713         |
| 残日の聲                                    | Real   | `6JhMVGMfc6g`               | zip 콤보 936, 노트 1472        |
| 羊皮紙の上の銀河                            | Hard   | `vtiOz54fMSk`               | zip 콤보를 못 읽음             |

## 영상 없음 603

603채보(353곡)는 모두 곡 이름으로 유튜브 검색까지 했다. 439개는 플레이 영상 자체를 못 찾았고 164개는 쓸 수 없는 영상만 있다. Expert · Real 20개는 다음과 같다.

Audite Nostalgia E · Ave E · Element of SPADA (BEMANI SYMPHONY NOSTALGIA mix) E · FLOWER (BEMANI SYMPHONY NOSTALGIA mix) E · Forgery E · Globe Glitter E · Homesick Pt.2&3 (Nostalgia Edition) E · Illegal Harmony E · JOMANDA (BEMANI SYMPHONY NOSTALGIA mix) E · nostos algos E · Storm of Suspicion E · アルルの女第二組曲よりファランドール E · ラ・カンパネラ R · 主よ、人の望みの喜びよ E · 交響詩 「魔女狩り」 E · 動物の謝肉祭より第7曲「水族館」 E · 千本桜 E · 千本桜 R · 量子の海のリントヴルム (BEMANI SYMPHONY NOSTALGIA mix) E · 魔笛より夜の女王のアリア E

JOMANDA 는 제목에 난이도가 없는 직접 캡처 `j-NY0zNEVBE` 가 있는데 난이도는 확인하지 못했다.

채보 한 줄씩의 전체 목록(982줄)은 리포에 넣지 않고 세션 공유 폴더의 `unpublished-charts-20261231.tsv` 에 두었다.

## 찾은 범위

`run_queue.py` 가 쓰던 채널 다섯(EXP Channel, Ukyo☆, 音ゲー譜面集, GREENKUN, plum693)과 검색에서 새로 찾은 채널 20개의 전체 목록을 봤다. 공개 채보가 없고 뽑을 zip 도 없던 454곡은 곡마다 「ノスタルジア 곡명」 으로 유튜브 검색 결과 15개를 봤고, 결과가 빈약한 12곡과 제목에 `-` 가 든 10곡은 검색어를 바꿔 다시 찾았다. 직접 캡처 채널의 제목에 난이도가 없는 영상은 결과 화면을 열어 확인했다. 직접 캡처인지 카메라 촬영인지는 채널마다 표본 화면 1–4장으로 판정해서, 카메라 채널로 본 곳의 영상은 하나씩 열지 않았다. 검색 결과 15개 밖과 유튜브 밖 사이트는 보지 않았다. 로봇 확인과 403 은 나오지 않았고 쿠키는 쓰지 않았다.

## 파이프라인 상태

| 항목                                                         | 상태                                                                                      |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `run_song.sh` · `run_queue.py`                               | 있음. `run_queue` 는 import 확인, 러너 둘은 `--help` 실행 확인                            |
| `.venv` · `.venv312`                                         | 있음. torch 2.11.0 · cv2 4.14.0, MPS 사용 가능                                            |
| 모델 파일                                                    | `vid2bmap/.../best.ckpt`, `vid2bmap-lr/.../best.ckpt` · `color_best.ckpt` 있음            |
| `tools/batch/official.json` · `reference/nosdata_notes.json` | 있음. official 은 28곡, nosdata 는 10-19 파일                                             |
| `results/index.tsv` · `sql/`                                 | 있음(index 1,301줄)                                                                       |
| 새 yt-dlp(`ytdlp-venv`)                                      | 2026.09.27 실행됨. 목록 · 메타데이터 조회 성공. 90일 지났다는 경고. 내려받기는 시험 안 함 |
| 옛 yt-dlp(`.venv/bin/yt-dlp`)                                | 2026.08.19                                                                                |
| 대기열 프로세스                                              | 없음(`run_queue.pid` 는 남은 옛 번호)                                                     |
| 디스크                                                       | 남은 107GB, 파이프라인 폴더 119GB(그중 `out` 115GB). 대기열의 하한은 20GB                 |
| ffmpeg · ffprobe                                             | 있음                                                                                      |

11-20 저장공간 정리(세션 「영상 추출 저장공간 정리 후보 찾기」)에서 지운 것은 `out/*.before-*` 폴더 278개와 `dataset_work/lr` 이다. 러너가 쓰는 파일이 아니어서 새 추출에는 영향이 없다. 실제 추출은 돌려 보지 않았다.

막히거나 정해야 하는 것:

1. 곡 목록 거르기. `run_queue.py` 는 `music-catalog.json` 에 없는 곡을 버린다. 신곡 4곡은 목록을 갱신하거나 `run_song.sh` 로 곡마다 메타를 만들어 돌려야 한다.
2. 쿠키. `run_queue.py` 는 내려받을 때 `--cookies-from-browser "chrome:Profile 2"` 를 늘 붙이고, 다른 채널 목록을 읽을 때도 붙인다. 돌리려면 사용자 허락이 다시 필요하다.
3. 공개 도구. `tools/publish/publish.check.ts` 와 `tools/batch/convert.check.ts` 가 불러오는 `lib/chart-pattern/vid2bmap.ts` 가 리포에 없다(2026-11-10 `2bf74463` 에서 파일을 나눔). 지금 리포에서는 노트 수 대조와 일괄 공개 SQL 생성이 실패할 것이다. 추출과 에디터 「영상 추출 가져오기」 는 이 파일을 쓰지 않는다. 실행해 보지는 않았다.
4. 대조 기준. グリーンリーフ症候群 · アラゴネーズ · 闘牛士 는 nosdata 파일에 없다. 위 신규 표의 BEMANIWiki 노트 수로 대조해야 한다.
5. 대상 지정. `--only <영상 ID>` 없이 돌리면 신규 밖의 곡도 뽑는다. 다시 뽑지 않는 목록(`PUBLISHED_KEYS`)에는 10-19 · 10-27 두 파일만 있다.
6. 검색으로 새로 찾은 채널. `run_queue.py` 는 채널 다섯 곳만 읽으므로, 다른 채널 영상은 `run_song.sh` 로 영상마다 돌려야 한다.

## 미확인

- 후보 영상의 콤보 끝값과 노트 수 일치. 추출해야 알 수 있다.
- 나군 영상의 화면 영역이 러너와 맞는지.
- 공식 사이트의 수록일 공지. `.../op3/welcome/` 만 열렸고 공지 쪽 주소(`info/index.html`)는 404 였다.
- 闘牛士의 RemyWiki 기재.
- 春の歌 Hard `871qdYQ7Ogc` 의 난이도.
- `sql/bulk_publish_20261114a.sql` 의 운영 실행 여부.

화면 캡처와 검색 결과 원본은 세션 스크래치패드에만 있다(`/private/tmp/claude-501/s/575237895307/scratchpad/`). 재부팅하면 지워진다.

## 주장 장부

| 번호 | 주장(숫자 포함)                                                | 근거 인용문                                                                                                                              | 출처(URL 또는 파일:줄)                                                                             | 쓴 세션이 열어 봄 | 대조한 세션이 직접 열어 봄 | 결과 |
| ---- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------- | -------------------------- | ---- |
| 1    | 9-10 뒤 신곡은 3곡(10/29 · 12/03 · 12/10)                      | 「2026/12/03 \| カルメン第一組曲よりアラゴネーズ」, 「2026/12/10 \| カルメン第一組曲より闘牛士」, 「2026/10/29 \| グリーンリーフ症候群」 | https://bemaniwiki.com/?ノスタルジア+Op.3/新曲リスト (Last-modified 2026-12-11)                    | 예                |                            |      |
| 2    | 9-10 뒤 Real 추가 10개(신곡 3곡 포함, 기존 곡 7개)             | 「2026/09/24 \| 月の光 \| 7 \| ◆1」, 「2026/12/24 \| ラ・カンパネラ \| 12 \| ◆2」                                                        | https://bemaniwiki.com/?ノスタルジア+Op.3/nos (Last-modified 2026-12-24)                           | 예                |                            |      |
| 3    | Somebody Stole My Gal 은 8-27 수록, 노트 163 · 322 · 723 · 832 | 「2026/08/27 \| Somebody Stole My Gal \| レオ・ウッド \| 3 \| 163 \| 6 \| 322 \| 9 \| 723 \| ◆1 (10) \| 832」                            | 1번과 같은 쪽                                                                                      | 예                |                            |      |
| 4    | 신곡 3곡의 레벨과 노트 수(闘牛士 예)                           | 「2026/12/10 \| カルメン第一組曲より闘牛士 \| ビゼー \| 3 \| 318 \| 6 \| 517 \| 11 \| 1198 \| ◆2 (12) \| 1495」                          | 1번과 같은 쪽                                                                                      | 예                |                            |      |
| 5    | RemyWiki 날짜 일치                                             | 「Added on October 29th, 2026」, 「Purchasable from December 24th, 2026」                                                                | https://remywiki.com/AC_NST_Op.3 (last edited 27 December 2026)                                    | 예                |                            |      |
| 6    | 月の光 · 夢ハ夢 Real 추출 완료                                 | 「月の光 Real sGf0bUoDXA0 634」, 「夢ハ夢ノママデ Real 8WWL5eiStlk 1084」                                                                | `~/noslog-vid2bmap/results/index.tsv`, `sql/bulk_publish_20261019.sql`                             | 예                |                            |      |
| 7    | 러너는 곡 목록에 없는 곡을 버린다                              | `if on_site is not None and (title_key(song), part_diff) not in on_site:`                                                                | `~/noslog-vid2bmap/run_queue.py` `queue()`                                                         | 예                |                            |      |
| 8    | 변환 코드 파일이 없어짐                                        | `from "@/lib/chart-pattern/vid2bmap";`                                                                                                   | `~/noslog-vid2bmap/tools/publish/publish.check.ts`, 커밋 `2bf74463`                                | 예                |                            |      |
| 9    | 운영 2,190 · 공개 1,208 · 없음 982                             | 「published 1208, none 982」(집계 출력)                                                                                                  | 운영 SELECT CSV(지금은 파일 없음), `check_new_charts_20261231.sql`                                 | 예                |                            |      |
| 10   | ラ・カンパネラ Real 의 plum 영상은 Recital                     | 「RECITAL RESULT」                                                                                                                       | https://www.youtube.com/watch?v=IkWq1E7AWm4 (끝부분)                                               | 예                |                            |      |
| 11   | plum693 Op.3 후보는 Recital                                    | 「RECITAL RESULT」                                                                                                                       | https://www.youtube.com/watch?v=j6m--l8Nn_Y , https://www.youtube.com/watch?v=QGzKth6Y6Dw (끝부분) | 예                |                            |      |
| 12   | zip 있음 61 가운데 55 는 변환 노트 수가 다름(예: 167 대 1107)  | 「-7BqatXtowU なまいきプリンセス 167 1107 -940」                                                                                         | `~/noslog-vid2bmap/out/check/report.tsv`                                                           | 예                |                            |      |
| 13   | wZRH 영상은 베토벤 トルコ行進曲 Normal 223                     | 「Normal」 「Turkish March Beethoven」 「Max Combo 223」                                                                                 | https://www.youtube.com/watch?v=wZRHCWvt0X4 (끝부분)                                               | 예                |                            |      |
| 14   | 대기 목록 290줄, 겹치는 채보 0                                 | 「rows 290 … dupes []」                                                                                                                  | `~/noslog-vid2bmap/new_queue_20261231.tsv`                                                         | 예                |                            |      |

| 15 | 영상 없음의 곡은 모두 곡 이름 검색을 함 | 「searched charts 787 songs 441 not searched 0 0」 | 세션 스크래치패드 `yt/search_all.tsv` | 예 | | |

| 16 | 다른 버전 9줄을 더해 299줄 | 「added 9」 「rows 299 badcols 0」 | `~/noslog-vid2bmap/new_queue_20261231.tsv` | 예 | | |

뒷받침 수 / 전체 수: 0 / 16 (대조 전)

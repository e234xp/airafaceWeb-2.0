import { test, expect, Page } from '../../helpers/test';
import { readFileSync } from 'node:fs';
import { TMP_DIR, writeFile } from '../../helpers/files';
import { Kind, cleanupPersons, createPersonViaUI, fillPersonForm, gotoPersons, openAddPerson, searchPersons } from '../../helpers/persons';
import { bodyRows } from '../../helpers/tables';

// 來源 E2E-TEST-PLAN.md：PPL-005、PPL-017、VIS-005、VIS-012（註冊照片：選擇檔案；限制 10MB、最小臉 100x100、含清楚正臉）。
// 2026-12-02 需求變更（使用者確認）：前端不再檢查人臉與臉部尺寸，選了就採用；照片合不合格由後端判定，
// 按「註冊」後後端用回應的 feature 欄位回報，前端跳「…但照片上傳失敗」。判定方式也經使用者同意改成驗這個流程。
// 「拍攝照片」需要 webcam，無法自動化，列為未驗證。測試人員 e2e- 開頭，afterEach 以獨立 Admin 環境清理。
// 同一張人臉不能同時註冊給多人，因此每個測項一次只留一位帶人臉的測試人員。

const FACE = 'e2e/fixtures/face.jpg';
const token = () => Date.now().toString(36).slice(-5);
const created: Array<{ id: string; kind: Kind }> = [];
test.afterEach(async ({ browser }) => {
  const items = created.splice(0);
  for (const kind of ['person', 'visitor'] as Kind[]) await cleanupPersons(browser, items.filter((i) => i.kind === kind).map((i) => i.id), kind);
});

const nextButton = (page: Page) => page.getByRole('button', { name: '下一步' });
const stepImgs = (page: Page) => page.locator('.card.d-block img'); // [0]=註冊照片 [1]=顯示用照片
const regSrc = async (page: Page) => (await stepImgs(page).nth(0).getAttribute('src')) ?? '';

async function pickRegPhoto(page: Page, file: string) {
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: '選擇照片' }).nth(0).click()]);
  await fc.setFiles(file);
}

/** 由 face.jpg 在頁面內以 canvas 產生變體：scale＝人臉縮放比例；noisy＝加雜訊讓檔案變大（用於 >10MB）。 */
async function makeVariant(page: Page, name: string, opts: { size: number; scale: number; noisy?: boolean; png?: boolean }) {
  const b64 = readFileSync(FACE).toString('base64');
  const dataUrl = await page.evaluate(
    async ({ b64: data, size, scale, noisy, png }) => {
      const img = new Image();
      img.src = `data:image/jpeg;base64,${data}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, size, size);
      if (noisy) {
        const id = g.getImageData(0, 0, size, size);
        for (let i = 0; i < id.data.length; i += 4) {
          id.data[i] = Math.random() * 255;
          id.data[i + 1] = Math.random() * 255;
          id.data[i + 2] = Math.random() * 255;
          id.data[i + 3] = 255;
        }
        g.putImageData(id, 0, 0);
      }
      const w = size * scale;
      g.drawImage(img, (size - w) / 2, (size - w) / 2, w, w);
      return c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.95);
    },
    { b64, ...opts },
  );
  return writeFile(`${TMP_DIR}/${name}`, Buffer.from(dataUrl.split(',')[1], 'base64'));
}

/** 選擇註冊照片後判定是否被採用：預覽換成這張照片即採用；否則回報畫面上的提示文字。 */
async function tryPick(page: Page, file: string) {
  const before = await regSrc(page);
  await pickRegPhoto(page, file);
  // 預覽一換就往下走。上限沿用原本的 20 秒（超過 10MB 的圖要讀檔再重存成 JPEG，比較久），需求變更後還沒重新量過
  const accepted = await expect.poll(() => regSrc(page), { timeout: 20000 }).not.toBe(before).then(() => true, () => false);
  const hints = (await page.locator('.card.d-block .invalid-feedback, .swal2-popup, .el-message').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { accepted, hints };
}

/** 按「註冊」送出，回傳後端對這次新增或修改的回應（照片被人臉引擎拒絕時 feature 是 "face not found" 或 "face too small"）。 */
async function submitAndGetResult(page: Page) {
  const saveResponse = page.waitForResponse((response) => /\/airafacelite\/(create|modify)(person|visitor)$/.test(response.url()) && response.request().method() === 'POST');
  await page.getByRole('button', { name: '註冊' }).click();
  return (await saveResponse).json();
}

const regImgInList = async (page: Page, id: string) =>
  (await bodyRows(page).filter({ hasText: id }).first().locator('img').first().getAttribute('src')) ?? '';

const addIds = (kind: Kind) => {
  const id = `e2e-ph-${token()}`;
  created.push({ id, kind });
  return id;
};

async function checkAdd(page: Page, kind: Kind, label: string) {
  const note = (type: string, description: string) => test.info().annotations.push({ type, description });
  // 1) 合格照片：預覽顯示、註冊成功、列表顯示註冊照片
  const id = addIds(kind);
  await openAddPerson(page, kind);
  await fillPersonForm(page, { id, name: `e2e註冊照片${label}` });
  await nextButton(page).click();
  const ok = await tryPick(page, FACE);
  note('觀察', `合格人臉照（640x640，臉約 340px）：${ok.accepted ? '預覽已顯示' : '預覽未改變'}；提示：${ok.hints.join('｜') || '無'}`);
  expect(ok.accepted, `合格人臉照沒有被接受：${ok.hints.join('｜')}`).toBe(true);
  await page.getByRole('button', { name: '註冊' }).click();
  await expect(page.getByText('註冊完成')).toBeVisible();
  await page.getByRole('button', { name: '完成' }).click();
  await searchPersons(page, id);
  expect(await regImgInList(page, id), '註冊後列表的註冊照片仍是空白圖').toContain('data:image/jpeg');
  await checkBackendJudgesPhoto(page, kind, `新增${label}`, async () => {
    await openAddPerson(page, kind);
    await fillPersonForm(page, { id: addIds(kind), name: `e2e註冊照片不合格${label}` });
    await nextButton(page).click();
  });
}

/**
 * 不合格的註冊照片：前端選擇時不擋（預覽換成這張），按「註冊」後由後端判定。每種各開新表單，避免前一次的狀態影響。
 * - 無人臉：判定。後端應回 feature "face not found"，資料照樣存檔，畫面跳「…但照片上傳失敗」。
 * - 臉太小：只記觀察、不判定後端結果。後端的臉部尺寸門檻沒有規格依據（使用者 2026-12-02 同意先記觀察）。
 * - 超過 10MB：只記觀察、不送出。照片大小已無限制（使用者 2026-10-15 確認）。
 */
async function checkBackendJudgesPhoto(page: Page, kind: Kind, label: string, openForm: () => Promise<void>) {
  const note = (description: string) => {
    console.log('OBS', description);
    test.info().annotations.push({ type: '觀察', description });
  };

  // 無人臉（純白圖）
  await openForm();
  const noFace = await tryPick(page, await makeVariant(page, 'noface.jpg', { size: 640, scale: 0 }));
  expect(noFace.accepted, `${label}｜無人臉照片在選擇時就被前端擋下：${noFace.hints.join('｜')}`).toBe(true);
  const noFaceResult = await submitAndGetResult(page);
  expect(noFaceResult.feature, `${label}｜無人臉照片，後端回應的 feature`).toBe('face not found');
  // 這個彈窗 3 秒後自己消失，所以緊接在收到回應之後檢查
  await expect(page.getByText('照片上傳失敗')).toBeVisible();
  await expect(page.getByText('註冊完成')).toBeVisible();

  // 臉太小：原圖的臉約 340px，縮成 0.2 倍約 68px
  await openForm();
  const smallFace = await tryPick(page, await makeVariant(page, 'smallface.jpg', { size: 640, scale: 0.2 }));
  expect(smallFace.accepted, `${label}｜臉太小的照片在選擇時就被前端擋下：${smallFace.hints.join('｜')}`).toBe(true);
  const smallFaceResult = await submitAndGetResult(page);
  note(`${label}｜臉太小（640x640 圖內臉約 68px）：後端回應 message=${smallFaceResult.message}、feature=${smallFaceResult.feature}（不判定）`);

  // 超過 10MB（含清楚正臉）
  const oversizeFile = await makeVariant(page, 'oversize.png', { size: 2600, scale: 0.5, noisy: true, png: true });
  expect(readFileSync(oversizeFile).length).toBeGreaterThan(10 * 1024 * 1024);
  await openForm();
  const oversize = await tryPick(page, oversizeFile);
  note(`${label}｜超過 10MB：${oversize.accepted ? '被採用（預覽已改變）' : '預覽未改變'}；提示：${oversize.hints.join('｜') || '無'}（不判定）`);
}

async function checkEdit(page: Page, kind: Kind, label: string) {
  const id = addIds(kind);
  await createPersonViaUI(page, { id, name: `e2e改註冊照片${label}` }, kind);
  await searchPersons(page, id);
  const beforeSrc = await regImgInList(page, id);
  const openEdit = async () => {
    await gotoPersons(page, kind);
    await searchPersons(page, id);
    await bodyRows(page).filter({ hasText: id }).first().getByRole('button', { name: '編輯' }).click();
    await page.getByRole('button', { name: '下一步' }).waitFor();
    await nextButton(page).click();
  };
  await openEdit();
  const ok = await tryPick(page, FACE);
  test.info().annotations.push({ type: '觀察', description: `編輯：合格人臉照 ${ok.accepted ? '預覽已顯示' : '預覽未改變'}；提示：${ok.hints.join('｜') || '無'}` });
  expect(ok.accepted, `編輯時合格人臉照沒有被接受：${ok.hints.join('｜')}`).toBe(true);
  // 後端即使收下人員資料（message 為 ok），也會用 feature 欄位回報照片被人臉引擎拒絕（"face not found"、"face too small"），
  // 照片正常時 feature 是 "ok"。前端據此跳出「更新成功，但照片上傳失敗」，這個彈窗 3 秒後會自己消失。
  // 所以直接檢查回應的 feature，不靠畫面上看到「註冊完成」就當作照片成功，也不用賭彈窗還在不在。
  const modifyResult = await submitAndGetResult(page);
  expect(['face not found', 'face too small'], `編輯時合格人臉照被後端拒絕（feature：${modifyResult.feature}）`).not.toContain(modifyResult.feature);
  await expect(page.getByText('註冊完成')).toBeVisible();
  await expect(page.getByText('照片上傳失敗')).toHaveCount(0);
  await page.getByRole('button', { name: '完成' }).click();
  await gotoPersons(page, kind);
  await searchPersons(page, id);
  const afterSrc = await regImgInList(page, id);
  expect(afterSrc, '更新後列表的註冊照片沒有改變').not.toBe(beforeSrc);
  expect(afterSrc).toContain('data:image/jpeg');
  await checkBackendJudgesPhoto(page, kind, `編輯${label}`, openEdit);
}

test.describe('註冊照片', () => {
  test(
    '[PPL-005] 新增人員：註冊照片（選擇/拍攝）顯示，限制 10MB、最小臉 100x100 px、含清楚正臉',
    {
      annotation: [
        { type: '未驗證', description: '「拍攝照片」需要 webcam，無法自動化' },
      ],
    },
    async ({ page }) => checkAdd(page, 'person', '人員'),
  );
  test(
    '[PPL-017] 編輯人員：修改人員照片或重新拍攝（10MB、最小臉 100x100 px、含清楚正臉）',
    {
      annotation: [
        { type: '未驗證', description: '「重新拍攝」需要 webcam，無法自動化' },
      ],
    },
    async ({ page }) => checkEdit(page, 'person', '人員'),
  );
  test(
    '[VIS-005] 新增訪客：註冊照片（選擇/拍攝）、限制 10MB、最小臉 100x100 px、含清楚正臉',
    {
      annotation: [
        { type: '未驗證', description: '「拍攝照片」需要 webcam，無法自動化' },
      ],
    },
    async ({ page }) => checkAdd(page, 'visitor', '訪客'),
  );
  test(
    '[VIS-012] 編輯訪客：修改照片或重新拍攝',
    {
      annotation: [
        { type: '未驗證', description: '「重新拍攝」需要 webcam，無法自動化' },
      ],
    },
    async ({ page }) => checkEdit(page, 'visitor', '訪客'),
  );
});

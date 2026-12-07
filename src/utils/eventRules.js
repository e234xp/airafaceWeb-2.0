// 事件規則（門禁規則）相關的共用設定與查詢。
// 人員群組、影像裝置群組的列表都要知道「這個群組被幾條規則用到」，
// 有規則在用的群組不能刪除，所以兩邊必須用同一份動作類型清單抓「全部規則」，不能漏掉任何一種。

// 事件規則的所有動作類型（findeventhandle 的 action_type）
export const EVENT_ACTION_TYPES = ['http', 'line', 'telegram', 'mail', 'wiegand', 'iobox'];

/**
 * 抓全部事件規則。
 * @param {Vue} vm 元件實例，用來呼叫 $globalGetEventList
 * @returns {Promise<Array|null>} 規則陣列；API 失敗或回應格式不對時回傳 null（代表「不知道有哪些規則」）
 */
export async function fetchAllEventRules(vm) {
  const ret = await vm.$globalGetEventList('', EVENT_ACTION_TYPES);
  const list = ret && ret.data && ret.data.list;
  if (ret.error || !Array.isArray(list)) return null;
  return list;
}

/**
 * 算有幾條規則用到某個群組。
 * @param {Array|null} ruleList fetchAllEventRules 的結果
 * @param {string} groupField 規則裡存群組清單的欄位（人員群組是 group_list，影像裝置群組是 divice_groups）
 * @param {string[]} keys 群組在規則裡可能的寫法（uuid、名稱），任一個符合就算
 * @returns {number|null} 規則數量；ruleList 為 null 時回傳 null（不知道）
 */
export function countRulesUsingGroup(ruleList, groupField, keys) {
  if (!Array.isArray(ruleList)) return null;
  return ruleList.filter((rule) => {
    const groups = rule[groupField];
    return Array.isArray(groups) && keys.some((key) => groups.indexOf(key) >= 0);
  }).length;
}

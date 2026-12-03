const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
(async () => {
  const root = path.resolve(__dirname, '..');
  const source = fs.readFileSync(path.join(root, 'services/shopping-view.js'), 'utf8');
  const { shoppingGroups, shoppingCounts } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const shopping = { items: [
    { key: 'a', categoryId: '1', categoryName: '蔬菜', quantity: '100', purchased: false, deleted: false },
    { key: 'b', categoryId: '1', categoryName: '蔬菜', quantity: '适量', purchased: true, deleted: false },
    { key: 'c', categoryId: '2', categoryName: '肉蛋', quantity: '2', purchased: false, deleted: false },
    { key: 'd', categoryId: '2', categoryName: '肉蛋', quantity: '1', purchased: false, deleted: true }
  ] };
  const before = JSON.stringify(shopping);
  assert.deepEqual(shoppingCounts(shopping), { total: 3, purchased: 1 });
  assert.equal(shoppingGroups(shopping, false)[0].items.length, 2);
  assert.deepEqual(shoppingGroups(shopping, true).map(g => g.items.map(i => i.key)), [['a'], ['c']]);
  assert.equal(JSON.stringify(shopping), before, '筛选不改变已保存数据和数字/文字用量');
  assert.deepEqual(shoppingGroups(null, false), []);
  shopping.items.forEach(i => { i.deleted = true });
  assert.deepEqual(shoppingGroups(shopping, false), []);
  assert.deepEqual(shoppingCounts(shopping), { total: 0, purchased: 0 });
  console.log('PASS: 采购分类、未购买过滤、统计、删除保留与展示不修改原始数据');
})().catch(e => { console.error(e); process.exit(1) });

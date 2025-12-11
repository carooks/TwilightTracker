const fs = require('fs');
const xlsx = require('xlsx');
const p = "TI_4 Evernoob's Super Cheat Sheet 1.6.xlsx";
console.log('exists', fs.existsSync(p));
if (fs.existsSync(p)) {
  const wb = xlsx.readFile(p);
  console.log('sheets', wb.SheetNames.length);
  console.log(wb.SheetNames.slice(0,10));
}

pages.obat=el=>master(el,"obat",`
  <label>Nama obat<input name="nama" maxlength="100" required></label>
  <label>Golongan<input name="golongan" maxlength="50" required></label>
  <label>Produsen<input name="produsen" maxlength="60" required></label>
  <label>Nomor batch<input name="no_batch" maxlength="20" required></label>
  <label>Satuan<input name="satuan" maxlength="20" required></label>
  <label>Stok<input name="stok" type="number" min="0" required></label>
  <label>Harga satuan (Rp)<input name="harga" type="number" min="0" step="0.01" required></label>
  <label>Kedaluwarsa<input name="tgl_kadaluarsa" type="date" required></label>`,
  [["kode","Kode"],["nama","Obat"],["stok","Stok",r=>`<span class="${r.stok<20?"low":""}">${r.stok}</span>`],
   ["satuan","Satuan"],["harga","Harga",r=>rp(r.harga)],["tgl_kadaluarsa","Kedaluwarsa"]]);

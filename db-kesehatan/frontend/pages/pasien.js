pages.pasien=el=>master(el,"pasien",`
  <label>Nama<input name="nama" maxlength="100" required></label>
  <label>Tanggal lahir<input name="lahir" type="date" required></label>
  <label>Jenis kelamin<select name="jenis_kelamin" required><option value="">Pilih</option>
    <option value="L">Laki-laki</option><option value="P">Perempuan</option></select></label>
  <label>Nomor telepon<input name="telp" type="tel" pattern="[+]?[0-9]{8,15}" placeholder="8–15 digit" required></label>
  <label>Kota<input name="kota" maxlength="50"></label>
  <label>Penjamin<input name="penjamin" maxlength="30" required></label>`,
  [["no_rm","No. RM"],["nama","Nama"],["lahir","Lahir"],["telp","Telepon"],["penjamin","Penjamin"]]);

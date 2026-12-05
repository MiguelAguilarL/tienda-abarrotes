import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'cortes_arqueo.json');

/**
 * Almacenamiento local complementario para datos de arqueo físico del corte de caja
 * (retiros_efectivo, conteo_fisico, efectivo_esperado, diferencia) sin alterar
 * el esquema oficial de MySQL (references/bd/estructura.sql).
 */
export const cortesArqueoStore = {
  async readAll() {
    try {
      const raw = await readFile(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (error) {
      if (error.code === 'ENOENT') {
        return {};
      }
      throw error;
    }
  },

  async saveByCorteId(idCorteCaja, arqueoData) {
    await mkdir(DATA_DIR, { recursive: true });
    const current = await this.readAll();
    current[String(idCorteCaja)] = arqueoData;
    await writeFile(STORE_PATH, JSON.stringify(current, null, 2), 'utf8');
    return arqueoData;
  },
};

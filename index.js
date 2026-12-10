// @ts-check

const { isArray, prototype } = Array;
const { isFrozen } = Object;
const str = String;

/**
 * Escape a field within `'${field}'` single quotes.
 * Usable to pass directly strings within the `exec` utility,
 * without needing to use quotes around them.
 * @param {unknown} field
 * @returns {string}
 */
export const escape = field => `'${str(field).replace(/'/g, "''")}'`;

/** @typedef {import('./types/index.js').DB} DB */
/** @typedef {import('./types/index.js').PreparedStatement} PreparedStatement */
/** @typedef {import('./types/index.js').Cache} Cache */
/** @typedef {import('./types/index.js').Result} Result */
/** @typedef {import('./types/index.js').ExecResult} ExecResult */

/**
 * 
 * @param {Cache} wm
 * @param {TemplateStringsArray} template
 * @param {DB} DB
 * @returns {PreparedStatement}
 */
const get = (wm, template, DB) => {
  let stmt = wm.get(template);
  if (!stmt) wm.set(template, (stmt = DB.prepare(template.join('?'))));
  return stmt;
};

/**
 * @param {TemplateStringsArray} template
 * @param {unknown[]} fields
 * @returns {TemplateStringsArray}
 */
const guard = (template, { length }) => {
  if (!(isArray(template) && isFrozen(template) && (template.length - 1) === length))
    throw new SyntaxError('Invalid template: ' + str(template));
  return template;
};

const handler = {
  /**
   * @param {ReadonlyArray<Record<string | symbol, unknown>>} list
   * @param {string | symbol} prop
   * @returns {unknown[]}
   */
  get: (list, prop) => list.map(item => item[prop]),
};

/**
 * @template {Record<string, unknown>} T
 * @param {readonly T[]} list
 * @returns {import('./types/index.js').MappedList<T>}
 */
export const map = list => /** @type {import('./types/index.js').MappedList<T>} */ (new Proxy(list, handler));

/** @type {WeakMap<DB, import('./types/index.js').D1Tags>} */
const dbs = new WeakMap;

/**
 * @param {DB} DB
 * @returns {import('./types/index.js').D1Tags}
 */
export default DB => {
  let db = dbs.get(DB);
  if (!db) {
    /** @type {Cache} */
    const wm = new WeakMap;

    /**
     * @param {'first' | 'raw'} name
     * @returns {(this: unknown[], template: TemplateStringsArray, ...fields: unknown[]) => Promise<import('./types/index.js').D1FirstCurried | import('./types/index.js').D1RawRows | import('./types/index.js').D1RawRowsWithNames>}
     */
    const action = name => function (template, ...fields) {
      // @ts-ignore
      return get(wm, guard(template, fields), DB).bind(...fields)[name](...this);
    };

    /**
     * Runtime behavior matches `AugmentedFactory`; RHS widened with `any` for the implementation.
     * @type {import('./types/index.js').AugmentedFactory}
     */
    const augmented = /** @type {any} */ (
      /**
       * @param {'first' | 'raw'} name
       */
      name => {
        const fn = action(name);
        /**
         * Shared implementation; overloads live on `AugmentedFactory` / `AugmentedFirst` / `AugmentedRaw`.
         * @param {TemplateStringsArray | unknown} template
         * @param {...unknown} fields
         */
        const tag = (template, ...fields) => (
          fields.length === 0 && !isArray(template) ?
            fn.bind([template]) :
            fn.call(prototype, /** @type {TemplateStringsArray} */ (template), ...fields)
        );
        return tag;
      }
    );

    /**
     * One prepared statement, one bound statement per row. Each interpolation
     * is a column array; all columns must have the same length.
     * @param {TemplateStringsArray} template
     * @param {...unknown[]} fields
     */
    const batch = (template, ...fields) => {
      guard(template, fields);
      let rows = 0;
      for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        if (!isArray(field) || (i > 0 && field.length !== rows))
          throw new SyntaxError('Invalid batch: ' + str(field));
        if (i === 0) rows = field.length;
      }
      if (!rows) return Promise.resolve([]);
      const stmt = get(wm, template, DB);
      const statements = [];
      for (let i = 0; i < rows; i++) {
        const values = [];
        for (let j = 0; j < fields.length; j++) values.push(fields[j][i]);
        statements.push(stmt.bind(...values));
      }
      return DB.batch(statements);
    };

    /**
     * @param {TemplateStringsArray} template
     * @param {unknown[]} fields
     * @returns {ExecResult}
     */
    const exec = (template, ...fields) => {
      let sql = guard(template, fields)[0];
      for (let i = 0; i < fields.length; i++)
        sql += str(fields[i]) + template[i + 1];
      return DB.exec(sql);
    };

    const first = augmented('first');

    const raw = augmented('raw');

    /**
     * @param {TemplateStringsArray} template
     * @param {unknown[]} fields
     * @returns {Result}
     */
    const run = (template, ...fields) => get(wm, guard(template, fields), DB).bind(...fields).run();

    db = { batch, exec, first, raw, run };
    dbs.set(DB, db);
  }
  return db;
};

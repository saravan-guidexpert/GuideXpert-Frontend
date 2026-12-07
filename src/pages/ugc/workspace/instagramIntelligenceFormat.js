const exact = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export const number = (value) => value == null ? 'Unavailable' : exact.format(value);
export const percent = (value) => value == null ? 'Unavailable' : number(value) + '%';
export const accountPath = (id) => '/ugc/admin/accounts/' + id;

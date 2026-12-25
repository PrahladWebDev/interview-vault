export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const LEVELS = ['Intern', 'Junior', 'Mid', 'Senior', 'Staff+'];
export const ROUNDS = ['Online Assessment', 'Phone Screen', 'Technical', 'System Design', 'Hiring Manager', 'Bar Raiser'];
export const LANGUAGES = [['javascript', 'JavaScript'], ['typescript', 'TypeScript'], ['python', 'Python'], ['java', 'Java'], ['cpp', 'C++'], ['go', 'Go'], ['rust', 'Rust']];
export const SORTS = [['newest', 'Newest first'], ['oldest', 'Oldest first'], ['changed', 'Recently changed'], ['title', 'Title A to Z'], ['easiest', 'Easiest first'], ['hardest', 'Hardest first'], ['rating', 'Highest rated'], ['due', 'Next revision']];
export const BOX_DAYS = [1, 3, 7, 15, 30, 60, 90];

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (iso) => new Date(`${iso}T12:00:00`);
export const longDay = (iso) => day(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDay = (iso) => day(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
export const dateOf = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
export const when = (d) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
export const inDays = (n) => (n === 0 ? 'today' : n === 1 ? 'tomorrow' : n < 0 ? `${plural(-n, 'day')} ago` : `in ${plural(n, 'day')}`);
export const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function marketDesk() {
    const INSTRUMENTS = [
        { symbol: 'AAPL', name: 'Apple Inc.', class: 'stock', decimals: 2, tick: 0.01, spread: 0.04, open: 228.54, mid: 229.12 },
        { symbol: 'MSFT', name: 'Microsoft Corp.', class: 'stock', decimals: 2, tick: 0.01, spread: 0.05, open: 425.80, mid: 427.35 },
        { symbol: 'NVDA', name: 'NVIDIA Corp.', class: 'stock', decimals: 2, tick: 0.01, spread: 0.03, open: 138.25, mid: 140.10 },
        { symbol: 'TSLA', name: 'Tesla Inc.', class: 'stock', decimals: 2, tick: 0.01, spread: 0.08, open: 342.10, mid: 339.85 },
        { symbol: 'AMZN', name: 'Amazon.com', class: 'stock', decimals: 2, tick: 0.01, spread: 0.04, open: 205.74, mid: 207.12 },
        { symbol: 'GOOGL', name: 'Alphabet Inc.', class: 'stock', decimals: 2, tick: 0.01, spread: 0.03, open: 172.30, mid: 171.05 },
        { symbol: 'BTC/USDT', name: 'Bitcoin', class: 'crypto', decimals: 2, tick: 1, spread: 8, open: 67420.50, mid: 67518.20 },
        { symbol: 'ETH/USDT', name: 'Ethereum', class: 'crypto', decimals: 2, tick: 0.1, spread: 0.8, open: 3512.40, mid: 3538.10 },
        { symbol: 'SOL/USDT', name: 'Solana', class: 'crypto', decimals: 2, tick: 0.01, spread: 0.08, open: 148.50, mid: 151.20 },
        { symbol: 'BNB/USDT', name: 'BNB', class: 'crypto', decimals: 2, tick: 0.01, spread: 0.15, open: 578.30, mid: 582.10 },
        { symbol: 'XRP/USDT', name: 'Ripple', class: 'crypto', decimals: 4, tick: 0.0001, spread: 0.0004, open: 0.5210, mid: 0.5245 },
        { symbol: 'ADA/USDT', name: 'Cardano', class: 'crypto', decimals: 4, tick: 0.0001, spread: 0.0004, open: 0.4520, mid: 0.4498 }
    ];

    function buildInstrument(item) {
        const half = item.spread / 2;
        const bid = Number((item.mid - half).toFixed(item.decimals));
        const ask = Number((item.mid + half).toFixed(item.decimals));
        const pct = ((item.mid - item.open) / item.open) * 100;

        // Generate a believable 12-point history from open → mid
        const history = Array.from({ length: 12 }, (_, i) => {
            const t = i / 11;
            const noise = (Math.random() - 0.5) * item.tick * 15;
            return Number((item.open + (item.mid - item.open) * t + noise).toFixed(item.decimals));
        });
        history[history.length - 1] = item.mid;

        return { ...item, bid, ask, pct, history };
    }

    function cloneAll() {
        return INSTRUMENTS.map(buildInstrument);
    }

    return {
        // state
        theme: 'dark',
        instruments: cloneAll(),
        assetFilter: 'all',
        activeSymbol: 'AAPL',
        streaming: true,
        balance: 10000,
        qty: 10,
        positions: [],
        tradeNote: '',
        wibTime: 'WIB 00:00:00',

        // lifecycle
        init() {
            const saved = localStorage.getItem('mkt-theme') || 'dark';
            this.theme = saved;
            document.documentElement.setAttribute('data-bs-theme', saved);

            this.updateClock();
            setInterval(() => this.updateClock(), 1000);
            setInterval(() => { if (this.streaming) this.tickPrices(); }, 1500);
        },

        // computed
        get filteredInstruments() {
            if (this.assetFilter === 'all') return this.instruments;
            return this.instruments.filter(i => i.class === this.assetFilter);
        },

        get current() {
            return this.instruments.find(i => i.symbol === this.activeSymbol) || this.instruments[0];
        },

        get wibClock() {
            return this.wibTime.replace(/^WIB\s+/, '');
        },

        get dateStr() {
            return new Intl.DateTimeFormat('en-GB', {
                day: '2-digit', month: 'short', year: 'numeric'
            }).format(new Date()).toUpperCase();
        },

        get requiredMargin() {
            const q = Math.max(0.0001, Number(this.qty) || 0);
            return (q * this.current.mid) / 10; // 10x leverage
        },

        get totalPnl() {
            return this.positions.reduce((sum, p) => sum + this.calcPnl(p), 0);
        },

        // chart math
        get chartYFn() {
            const pts = this.current.history;
            const vals = [this.current.open, ...pts];
            const min = Math.min(...vals);
            const max = Math.max(...vals);
            const span = max - min || this.current.tick;
            return (val) => 10 + (100 - 20) - ((val - min) / span) * (100 - 20);
        },

        get linePoints() {
            const pts = this.current.history;
            const yFn = this.chartYFn;
            return pts.map((v, i) => {
                const x = (i / (pts.length - 1)) * 500;
                return `${x.toFixed(1)},${yFn(v).toFixed(1)}`;
            }).join(' ');
        },

        get areaPoints() {
            return `0,120 ${this.linePoints} 500,120`;
        },

        get openLineY() {
            return this.chartYFn(this.current.open).toFixed(1);
        },

        // actions
        selectInstrument(sym) {
            const newInstr = this.instruments.find(i => i.symbol === sym);
            if (newInstr && newInstr.class !== this.current.class) {
                this.qty = newInstr.class === 'stock' ? 10 : 0.1;
            }
            this.activeSymbol = sym;
            this.tradeNote = '';
        },

        formatPrice(instr, val) {
            return Number(val).toFixed(instr.decimals);
        },

        formatUsd(val) {
            const sign = val < 0 ? '-' : '';
            return `${sign}$${Math.abs(val).toLocaleString('en-US', {
                minimumFractionDigits: 2, maximumFractionDigits: 2
            })}`;
        },

        incrementQty() {
            const step = this.current.class === 'stock' ? 1 : 0.01;
            this.qty = Number((Number(this.qty) + step).toFixed(4));
        },

        decrementQty() {
            const step = this.current.class === 'stock' ? 1 : 0.01;
            const min = this.current.class === 'stock' ? 1 : 0.01;
            this.qty = Math.max(min, Number((Number(this.qty) - step).toFixed(4)));
        },

        tickPrices() {
            this.instruments.forEach(i => {
                const move = (Math.random() - 0.5) * i.tick * 4;
                const half = i.spread / 2;
                const newMid = Number((i.mid + move).toFixed(i.decimals));

                i.mid = Math.max(i.tick * 10, newMid);
                i.bid = Number((i.mid - half).toFixed(i.decimals));
                i.ask = Number((i.mid + half).toFixed(i.decimals));
                i.pct = ((i.mid - i.open) / i.open) * 100;

                i.history.push(i.mid);
                if (i.history.length > 30) i.history.shift();
            });
        },

        openPosition(side) {
            const q = Math.max(0.0001, Number(this.qty) || 0);
            const margin = (q * this.current.mid) / 10;

            if (margin > this.balance) {
                this.tradeNote = 'Margin tidak cukup. Kurangi quantity atau reset.';
                return;
            }

            const entry = side === 'BUY' ? this.current.ask : this.current.bid;
            this.balance -= margin;
            this.positions.unshift({
                id: Date.now() + Math.random(),
                symbol: this.current.symbol,
                side,
                qty: q,
                entry,
                margin
            });

            this.tradeNote = `${side} ${q} ${this.current.symbol} @ ${entry.toFixed(this.current.decimals)} dibuka.`;
        },

        calcPnl(pos) {
            const instr = this.instruments.find(x => x.symbol === pos.symbol);
            if (!instr) return 0;
            const exit = pos.side === 'BUY' ? instr.bid : instr.ask;
            const diff = pos.side === 'BUY' ? (exit - pos.entry) : (pos.entry - exit);
            return diff * pos.qty;
        },

        closePosition(id) {
            const idx = this.positions.findIndex(p => p.id === id);
            if (idx === -1) return;
            const pos = this.positions[idx];
            const pnl = this.calcPnl(pos);
            this.balance += pos.margin + pnl;
            this.positions.splice(idx, 1);
            this.tradeNote = `Posisi ${pos.symbol} ditutup. P&L: ${pnl >= 0 ? '+' : ''}${this.formatUsd(pnl)}.`;
        },

        resetDesk() {
            this.instruments = cloneAll();
            this.balance = 10000;
            this.qty = 10;
            this.positions = [];
            this.tradeNote = 'Simulasi direset ke $10.000.';
        },

        toggleTheme() {
            this.theme = this.theme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-bs-theme', this.theme);
            localStorage.setItem('mkt-theme', this.theme);
        },

        updateClock() {
            const wib = new Intl.DateTimeFormat('id-ID', {
                timeZone: 'Asia/Jakarta',
                hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
            }).format(new Date()).replaceAll('.', ':');
            this.wibTime = `WIB ${wib}`;
        }
    };
}
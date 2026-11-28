function cryptoDesk() {
    const initialPairs = [
        {
            pair: "BTC/USDT", label: "Bitcoin / Tether", group: "MAJOR",
            decimals: 2, pipSize: 1.0, spreadPips: 0.5,
            openMid: 67420.50, mid: 67518.20,
            history: [67420.50, 67455.20, 67430.80, 67488.50, 67502.10, 67495.40, 67530.80, 67518.20]
        },
        {
            pair: "ETH/USDT", label: "Ethereum / Tether", group: "MAJOR",
            decimals: 2, pipSize: 0.1, spreadPips: 0.3,
            openMid: 3512.40, mid: 3538.10,
            history: [3512.40, 3518.20, 3515.60, 3524.80, 3530.50, 3528.10, 3540.20, 3538.10]
        },
        {
            pair: "SOL/USDT", label: "Solana / Tether", group: "MAJOR",
            decimals: 2, pipSize: 0.01, spreadPips: 0.1,
            openMid: 148.50, mid: 151.20,
            history: [148.50, 148.90, 148.70, 149.60, 150.20, 150.10, 151.00, 151.20]
        },
        {
            pair: "BNB/USDT", label: "BNB / Tether", group: "ALT",
            decimals: 2, pipSize: 0.01, spreadPips: 0.2,
            openMid: 578.30, mid: 582.10,
            history: [578.30, 578.90, 578.50, 579.80, 580.50, 580.20, 581.80, 582.10]
        },
        {
            pair: "XRP/USDT", label: "Ripple / Tether", group: "ALT",
            decimals: 4, pipSize: 0.0001, spreadPips: 2,
            openMid: 0.5210, mid: 0.5245,
            history: [0.5210, 0.5218, 0.5215, 0.5225, 0.5232, 0.5230, 0.5242, 0.5245]
        },
        {
            pair: "ADA/USDT", label: "Cardano / Tether", group: "ALT",
            decimals: 4, pipSize: 0.0001, spreadPips: 2,
            openMid: 0.4520, mid: 0.4498,
            history: [0.4520, 0.4515, 0.4518, 0.4510, 0.4505, 0.4508, 0.4500, 0.4498]
        }
    ];

    function buildPair(item) {
        const halfSpread = (item.spreadPips * item.pipSize) / 2;
        const bid = Number((item.mid - halfSpread).toFixed(item.decimals));
        const ask = Number((item.mid + halfSpread).toFixed(item.decimals));
        const changePips = (item.mid - item.openMid) / item.pipSize;
        return { ...item, bid, ask, changePips, history: [...item.history] };
    }

    function cloneInitialPairs() {
        return initialPairs.map(buildPair);
    }

    return {
        cryptoTheme: "phosphor",
        pairs: cloneInitialPairs(),
        pairGroup: "ALL",
        activePair: "BTC/USDT",
        streaming: true,
        balance: 10000,
        lotSize: 0.10,
        positions: [],
        tradeNote: "",
        wibTime: "WIB 00:00:00",

        init() {
            this.updateClock();
            setInterval(() => this.updateClock(), 1000);
            setInterval(() => { if (this.streaming) this.tickQuotes(); }, 1400);
        },

        get filteredPairs() {
            if (this.pairGroup === "ALL") return this.pairs;
            return this.pairs.filter(p => p.group === this.pairGroup);
        },

        get currentPair() {
            return this.pairs.find(p => p.pair === this.activePair) || this.pairs[0];
        },

        get wibClock() { return this.wibTime.replace(/^WIB\s+/, ""); },

        get dateStr() {
            const now = new Date();
            return new Intl.DateTimeFormat("en-GB", {
                day: "2-digit", month: "short", year: "numeric"
            }).format(now).toUpperCase();
        },

        get estimatedPipValue() {
            const lots = Math.max(0.01, Number(this.lotSize) || 0.01);
            return lots * 1; // $1 per pip per 1.0 lot
        },

        get requiredMargin() {
            const lots = Math.max(0.01, Number(this.lotSize) || 0.01);
            return lots * 1000;
        },

        get totalFloatingPnl() {
            return this.positions.reduce((sum, pos) => sum + this.calcPositionPnl(pos), 0);
        },

        _chartScale() {
            const p = this.currentPair;
            const allVals = [p.openMid, ...p.history];
            const min = Math.min(...allVals);
            const max = Math.max(...allVals);
            const span = max - min || p.pipSize;
            const h = 120;
            const yFor = val => h - ((val - min) / span) * (h - 20) + 10;
            return { yFor };
        },

        get linePoints() {
            const pts = this.currentPair.history;
            const { yFor } = this._chartScale();
            return pts.map((val, idx) => {
                const x = (idx / (pts.length - 1)) * 500;
                return `${x.toFixed(1)},${yFor(val).toFixed(1)}`;
            }).join(" ");
        },

        get areaPoints() { return `0,140 ${this.linePoints} 500,140`; },

        get openLineY() { return this._chartScale().yFor(this.currentPair.openMid).toFixed(1); },

        selectPair(code) { this.activePair = code; this.tradeNote = ""; },

        formatRate(item, val) { return Number(val).toFixed(item.decimals); },

        formatUsd(val) {
            const sign = val < 0 ? "-" : "";
            return `${sign}$${Math.abs(val).toLocaleString("en-US", {
                minimumFractionDigits: 2, maximumFractionDigits: 2
            })}`;
        },

        tickQuotes() {
            this.pairs.forEach(item => {
                const deltaPips = Math.floor(Math.random() * 5) - 2;
                const halfSpread = (item.spreadPips * item.pipSize) / 2;
                const nextMid = Number((item.mid + deltaPips * item.pipSize).toFixed(item.decimals));

                item.mid = Math.max(item.pipSize * 10, nextMid);
                item.bid = Number((item.mid - halfSpread).toFixed(item.decimals));
                item.ask = Number((item.mid + halfSpread).toFixed(item.decimals));
                item.changePips = (item.mid - item.openMid) / item.pipSize;

                item.history.push(item.mid);
                if (item.history.length > 25) item.history.shift();
            });
        },

        openPosition(side) {
            const lots = Math.max(0.01, Number(this.lotSize) || 0.01);
            const margin = lots * 1000;
            if (margin > this.balance) {
                this.tradeNote = "// margin tidak cukup untuk ukuran lot tersebut.";
                return;
            }
            const p = this.currentPair;
            const entryPrice = side === "BUY" ? p.ask : p.bid;
            const pipValue = lots * 1;

            this.balance -= margin;
            this.positions.unshift({
                id: Date.now() + Math.random(),
                pair: p.pair, side, lot: lots, entryPrice, margin,
                pipSize: p.pipSize, pipValue
            });
            this.tradeNote = `// ${side} ${lots.toFixed(2)} lot ${p.pair} opened @ ${entryPrice}.`;
        },

        calcPositionPnl(pos) {
            const p = this.pairs.find(x => x.pair === pos.pair);
            if (!p) return 0;
            const exitPrice = pos.side === "BUY" ? p.bid : p.ask;
            const rawDiff = pos.side === "BUY" ? (exitPrice - pos.entryPrice) : (pos.entryPrice - exitPrice);
            return (rawDiff / pos.pipSize) * pos.pipValue;
        },

        closePosition(id) {
            const idx = this.positions.findIndex(x => x.id === id);
            if (idx === -1) return;
            const pos = this.positions[idx];
            const pnl = this.calcPositionPnl(pos);
            this.balance += pos.margin + pnl;
            this.positions.splice(idx, 1);
            this.tradeNote = `// ${pos.pair} closed (${pnl >= 0 ? "+" : ""}${this.formatUsd(pnl)}).`;
        },

        resetDesk() {
            this.pairs = cloneInitialPairs();
            this.balance = 10000;
            this.lotSize = 0.10;
            this.positions = [];
            this.tradeNote = "// simulasi direset ke $10,000.00.";
        },

        toggleTheme() { this.cryptoTheme = this.cryptoTheme === "phosphor" ? "amber" : "phosphor"; },

        updateClock() {
            const now = new Date();
            const wib = new Intl.DateTimeFormat("id-ID", {
                timeZone: "Asia/Jakarta",
                hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
            }).format(now).replaceAll(".", ":");
            this.wibTime = `WIB ${wib}`;
        }
    };
}
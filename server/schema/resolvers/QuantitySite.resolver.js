const SiteModel = require('../../models/Site.model');
const ChannelModel = require('../../models/Channel.model');
const DataLoggerModel = require('../../models/DataLogger.model');
const IndexLoggerModel = require('../../models/IndexLogger.model');

const getSiteContext = async (siteid) => {
    const site = await SiteModel.GetSiteBySiteId(siteid);

    if (site.length === 0) {
        return null;
    }

    if (
        site[0].LoggerId === null ||
        site[0].LoggerId === undefined ||
        site[0].LoggerId === ''
    ) {
        return null;
    }

    let startHour = 6;

    if (site[0].StartHour !== null && site[0].StartHour !== undefined) {
        startHour = site[0].StartHour;
    }

    const channels = await ChannelModel.GetChannelByLoggerId(site[0].LoggerId);

    const channelForward = channels.find((el) => el.ForwardFlow === true);
    const channelReverse = channels.find((el) => el.ReverseFlow === true);
    const channelPressure =
        channels.find((el) => el.Pressure1 === true) ||
        channels.find((el) => el.Pressure2 === true);

    return {
        loggerId: site[0].LoggerId,
        startHour: startHour,
        channelForward: channelForward,
        channelReverse: channelReverse,
        channelPressure: channelPressure,
    };
};

// t_Data_Logger_ timestamps are UTC — compare directly
const calcStats = (flowRows, pressureRows, winStart, winEnd) => {
    const stats = {
        MinFlow: null,
        MaxFlow: null,
        AvgFlow: null,
        MinPressure: null,
        MaxPressure: null,
        AvgPressure: null,
    };

    const ws = winStart.getTime();
    const we = winEnd.getTime();

    const flows = flowRows
        .filter((r) => r.TimeStamp.getTime() >= ws && r.TimeStamp.getTime() < we)
        .map((r) => r.Value)
        .filter((v) => v != null && !isNaN(v));

    const pressures = pressureRows
        .filter((r) => r.TimeStamp.getTime() >= ws && r.TimeStamp.getTime() < we)
        .map((r) => r.Value)
        .filter((v) => v != null && !isNaN(v));

    if (flows.length > 0) {
        stats.MinFlow = Math.min(...flows);
        stats.MaxFlow = Math.max(...flows);
        stats.AvgFlow = flows.reduce((a, b) => a + b, 0) / flows.length;
    }

    if (pressures.length > 0) {
        stats.MinPressure = Math.min(...pressures);
        stats.MaxPressure = Math.max(...pressures);
        stats.AvgPressure =
            pressures.reduce((a, b) => a + b, 0) / pressures.length;
    }

    return stats;
};

// first index reading in [time, time + 1h] (model extends end by 1h)
const getIndexAt = async (channel, time) => {
    if (
        channel === undefined ||
        channel.ChannelId === null ||
        channel.ChannelId === undefined ||
        channel.ChannelId === ''
    ) {
        return null;
    }

    const found = await IndexLoggerModel.GetIndexLoggerByTimeStamp(
        channel.ChannelId,
        time.getTime(),
        time.getTime(),
    );

    if (found !== undefined && found.length > 0) {
        const v = found[0].ValueMeter;
        return (v != null && !isNaN(v)) ? v : null;
    }

    return null;
};

const calcQuantityAndIndex = async (ctx, winStart, winEnd) => {
    const forwardStart = await getIndexAt(ctx.channelForward, winStart);
    const forwardEnd = await getIndexAt(ctx.channelForward, winEnd);
    const reverseStart = await getIndexAt(ctx.channelReverse, winStart);
    const reverseEnd = await getIndexAt(ctx.channelReverse, winEnd);

    let quantity = null;

    if (forwardStart !== null && forwardEnd !== null) {
        quantity = forwardEnd - forwardStart;

        if (reverseStart !== null && reverseEnd !== null) {
            quantity -= reverseEnd - reverseStart;
        }
    }

    if (quantity === null || isNaN(quantity) || quantity < 0) {
        quantity = null;
    }

    return {
        Quantity: quantity,
        Index: forwardEnd,
    };
};

const buildRow = async (ctx, flowRows, pressureRows, timeStamp, winStart, winEnd) => {
    const stats = calcStats(flowRows, pressureRows, winStart, winEnd);
    const quantityIndex = await calcQuantityAndIndex(ctx, winStart, winEnd);

    return {
        TimeStamp: timeStamp,
        MinFlow: stats.MinFlow,
        MaxFlow: stats.MaxFlow,
        AvgFlow: stats.AvgFlow,
        MinPressure: stats.MinPressure,
        MaxPressure: stats.MaxPressure,
        AvgPressure: stats.AvgPressure,
        Index: quantityIndex.Index,
        Quantity: quantityIndex.Quantity,
    };
};

const fetchDataLoggerRows = async (channelId, fetchStart, fetchEnd) => {
    if (!channelId) return [];
    const rows = await DataLoggerModel.GetDataLoggerByTimeStamp(
        channelId,
        fetchStart.getTime().toString(),
        fetchEnd.getTime().toString(),
    );
    return rows !== undefined ? rows : [];
};

module.exports = {
    Query: {
        GetQuantityHourly: async (parent, { siteid, start, end }, context, info) => {
            const result = [];

            const ctx = await getSiteContext(siteid);

            if (ctx === null) {
                return result;
            }

            const startDate = new Date(parseInt(start));
            const endDate = new Date(parseInt(end));

            const fetchEnd = new Date(endDate);
            fetchEnd.setHours(fetchEnd.getHours() + 1);

            const [flowRows, pressureRows] = await Promise.all([
                fetchDataLoggerRows(ctx.channelForward?.ChannelId, startDate, fetchEnd),
                fetchDataLoggerRows(ctx.channelPressure?.ChannelId, startDate, fetchEnd),
            ]);

            const totalHours = Math.round(
                (endDate.getTime() - startDate.getTime()) / 3600000,
            );

            for (let i = 0; i <= totalHours; i++) {
                const winStart = new Date(startDate);
                winStart.setHours(winStart.getHours() + i);
                const winEnd = new Date(winStart);
                winEnd.setHours(winEnd.getHours() + 1);

                result.push(
                    await buildRow(ctx, flowRows, pressureRows, new Date(winStart), winStart, winEnd),
                );
            }

            return result;
        },
        GetQuantityDaily: async (parent, { siteid, start, end }, context, info) => {
            const result = [];

            const ctx = await getSiteContext(siteid);

            if (ctx === null) {
                return result;
            }

            const startDate = new Date(parseInt(start));
            const endDate = new Date(parseInt(end));

            const fetchStart = new Date(startDate);
            fetchStart.setHours(ctx.startHour, 0, 0, 0);
            const fetchEnd = new Date(endDate);
            fetchEnd.setDate(fetchEnd.getDate() + 1);
            fetchEnd.setHours(ctx.startHour, 0, 0, 0);

            const [flowRows, pressureRows] = await Promise.all([
                fetchDataLoggerRows(ctx.channelForward?.ChannelId, fetchStart, fetchEnd),
                fetchDataLoggerRows(ctx.channelPressure?.ChannelId, fetchStart, fetchEnd),
            ]);

            const totalDays = Math.round(
                (endDate.getTime() - startDate.getTime()) / 86400000,
            );

            for (let i = 0; i <= totalDays; i++) {
                const day = new Date(startDate);
                day.setDate(day.getDate() + i);

                const winStart = new Date(day);
                winStart.setHours(ctx.startHour, 0, 0, 0);
                const winEnd = new Date(winStart);
                winEnd.setDate(winEnd.getDate() + 1);

                result.push(await buildRow(ctx, flowRows, pressureRows, day, winStart, winEnd));
            }

            return result;
        },
        GetQuantityMonthly: async (parent, { siteid, start, end }, context, info) => {
            const result = [];

            const ctx = await getSiteContext(siteid);

            if (ctx === null) {
                return result;
            }

            const startDate = new Date(parseInt(start));
            const endDate = new Date(parseInt(end));

            const startMonth = new Date(
                startDate.getFullYear(),
                startDate.getMonth(),
                1,
                0,
                0,
                0,
            );

            const totalMonths =
                (endDate.getFullYear() - startDate.getFullYear()) * 12 +
                (endDate.getMonth() - startDate.getMonth());

            const fetchEnd = new Date(startMonth);
            fetchEnd.setMonth(fetchEnd.getMonth() + totalMonths + 1);
            fetchEnd.setHours(ctx.startHour, 0, 0, 0);

            const [flowRows, pressureRows] = await Promise.all([
                fetchDataLoggerRows(ctx.channelForward?.ChannelId, startMonth, fetchEnd),
                fetchDataLoggerRows(ctx.channelPressure?.ChannelId, startMonth, fetchEnd),
            ]);

            for (let i = 0; i <= totalMonths; i++) {
                const month = new Date(startMonth);
                month.setMonth(month.getMonth() + i);

                const winStart = new Date(month);
                winStart.setHours(ctx.startHour, 0, 0, 0);
                const winEnd = new Date(winStart);
                winEnd.setMonth(winEnd.getMonth() + 1);

                result.push(await buildRow(ctx, flowRows, pressureRows, month, winStart, winEnd));
            }

            return result;
        },
        GetQuantityYearly: async (parent, { siteid, start, end }, context, info) => {
            const result = [];

            const ctx = await getSiteContext(siteid);

            if (ctx === null) {
                return result;
            }

            const startDate = new Date(parseInt(start));
            const endDate = new Date(parseInt(end));

            const startYear = startDate.getFullYear();
            const totalYears = endDate.getFullYear() - startYear;

            const fetchStart = new Date(startYear, 0, 1, ctx.startHour, 0, 0);
            const fetchEnd = new Date(startYear + totalYears + 1, 0, 1, ctx.startHour, 0, 0);

            const [flowRows, pressureRows] = await Promise.all([
                fetchDataLoggerRows(ctx.channelForward?.ChannelId, fetchStart, fetchEnd),
                fetchDataLoggerRows(ctx.channelPressure?.ChannelId, fetchStart, fetchEnd),
            ]);

            for (let i = 0; i <= totalYears; i++) {
                const year = new Date(startYear + i, 0, 1, 0, 0, 0);

                const winStart = new Date(startYear + i, 0, 1, ctx.startHour, 0, 0);
                const winEnd = new Date(startYear + i + 1, 0, 1, ctx.startHour, 0, 0);

                result.push(await buildRow(ctx, flowRows, pressureRows, year, winStart, winEnd));
            }

            return result;
        },
    },
};

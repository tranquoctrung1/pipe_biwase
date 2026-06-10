const SiteModel = require('../../models/Site.model');
const ChannelModel = require('../../models/Channel.model');
const DailyDataModel = require('../../models/DailyData.model');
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
    const channelPressure1 = channels.find((el) => el.Pressure1 === true);

    return {
        loggerId: site[0].LoggerId,
        startHour: startHour,
        channelForward: channelForward,
        channelReverse: channelReverse,
        pressureField: channelPressure1 !== undefined ? 'Pressure1' : 'Pressure2',
    };
};

// t_DailyData timestamps are stored shifted +7h (see DailyData.model query bounds)
const filterRows = (rows, winStart, winEnd) => {
    const shiftedStart = new Date(winStart);
    shiftedStart.setHours(shiftedStart.getHours() + 7);
    const shiftedEnd = new Date(winEnd);
    shiftedEnd.setHours(shiftedEnd.getHours() + 7);

    return rows.filter(
        (el) =>
            el.TimeStamp.getTime() >= shiftedStart.getTime() &&
            el.TimeStamp.getTime() < shiftedEnd.getTime(),
    );
};

const calcStats = (rows, pressureField) => {
    const stats = {
        MinFlow: null,
        MaxFlow: null,
        AvgFlow: null,
        MinPressure: null,
        MaxPressure: null,
        AvgPressure: null,
    };

    const flows = [];
    const pressures = [];

    for (const el of rows) {
        if (el.ForwardFlow !== null && el.ForwardFlow !== undefined) {
            flows.push(el.ForwardFlow);
        }
        if (el[pressureField] !== null && el[pressureField] !== undefined) {
            pressures.push(el[pressureField]);
        }
    }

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
        return found[0].ValueMeter;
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

    if (quantity < 0) {
        quantity = null;
    }

    return {
        Quantity: quantity,
        Index: forwardEnd,
    };
};

const buildRow = async (ctx, rows, timeStamp, winStart, winEnd) => {
    const stats = calcStats(filterRows(rows, winStart, winEnd), ctx.pressureField);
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

const fetchRows = async (ctx, fetchStart, fetchEnd) => {
    const rows = await DailyDataModel.GetDailyDataBySiteIdTimeStamp(
        ctx.loggerId,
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

            const rows = await fetchRows(ctx, startDate, fetchEnd);

            const totalHours = Math.round(
                (endDate.getTime() - startDate.getTime()) / 3600000,
            );

            for (let i = 0; i <= totalHours; i++) {
                const winStart = new Date(startDate);
                winStart.setHours(winStart.getHours() + i);
                const winEnd = new Date(winStart);
                winEnd.setHours(winEnd.getHours() + 1);

                result.push(
                    await buildRow(ctx, rows, new Date(winStart), winStart, winEnd),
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

            const rows = await fetchRows(ctx, fetchStart, fetchEnd);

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

                result.push(await buildRow(ctx, rows, day, winStart, winEnd));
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

            const rows = await fetchRows(ctx, startMonth, fetchEnd);

            for (let i = 0; i <= totalMonths; i++) {
                const month = new Date(startMonth);
                month.setMonth(month.getMonth() + i);

                const winStart = new Date(month);
                winStart.setHours(ctx.startHour, 0, 0, 0);
                const winEnd = new Date(winStart);
                winEnd.setMonth(winEnd.getMonth() + 1);

                result.push(await buildRow(ctx, rows, month, winStart, winEnd));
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

            const rows = await fetchRows(ctx, fetchStart, fetchEnd);

            for (let i = 0; i <= totalYears; i++) {
                const year = new Date(startYear + i, 0, 1, 0, 0, 0);

                const winStart = new Date(startYear + i, 0, 1, ctx.startHour, 0, 0);
                const winEnd = new Date(startYear + i + 1, 0, 1, ctx.startHour, 0, 0);

                result.push(await buildRow(ctx, rows, year, winStart, winEnd));
            }

            return result;
        },
    },
};

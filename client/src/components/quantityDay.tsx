import {
    Grid,
    Button,
    Text,
    MultiSelect,
    MultiSelectProps,
    Flex,
    Table,
    Center,
} from '@mantine/core';

import { Fragment, useState, useRef, useEffect } from 'react';

import {
    convertDateToDateInput,
    convertDateToStringNotTimeForTitle,
} from '../utils/utils';

import {
    useGetSiteIsMeterQuery,
    useGetQuantityDailyQuery,
} from '../__generated__/graphql';

import { useSelector } from 'react-redux';

import { CurrentSiteReportState } from '../features/currentSiteReport';

import { sortByFixedSiteOrder } from '../utils/siteOrder';

import * as XLSX from 'xlsx';
import uuid from 'react-uuid';

const renderMultiSelectOption: MultiSelectProps['renderOption'] = ({
    option,
}) => <Text>{option.value}</Text>;

const QuantityDayComponent = () => {
    const [errorStartDate, setErrorStartDate] = useState('');
    const [errorEndDate, setErrorEndDate] = useState('');
    const [errorChoiceSite, setErrorChoiceSite] = useState('');
    const [errorChoiceChannel, setErrorChoiceChannel] = useState('');
    const [contentTable, setContentTable] = useState(null);
    const [contentHeader, setContentHeader] = useState(null);
    const [listSite, setListSite] = useState([]);
    const [siteData, setSiteData] = useState([]);
    const [choiceSite, setChoiceSite] = useState([]);
    const [choiceChannel, setChoiceChannel] = useState([
        'Ap Luc',
        'Luu Luong',
        'San Luong',
        'Luy Ke',
    ]);
    const tableRef = useRef(null);
    const [isFlowChannel, setIsFlowChannel] = useState(true);
    const [isQuantityChannel, setIsQuantityChannel] = useState(true);
    const [isIndexChannel, setIsIndexChannel] = useState(true);
    const [isPressureChannel, setIsPressureChannel] = useState(true);
    const [_, setData] = useState([]);
    const [loading, setLoading] = useState(false);

    const currentSiteReport = useSelector(CurrentSiteReportState);

    const start = new Date(Date.now());
    const end = new Date(Date.now());
    start.setDate(start.getDate() - 4);
    start.setHours(0, 0, 0, 0);

    end.setHours(0, 0, 0, 0);

    const [startDate, setStartDate] = useState<Date | null>(start);
    const [endDate, setEndDate] = useState<Date | null>(end);

    const { refetch: getSites } = useGetSiteIsMeterQuery();
    const { refetch: getQuantityDay } = useGetQuantityDailyQuery();

    useEffect(() => {
        getSites()
            .then((res) => {
                if (res?.data?.GetSiteIsMeter) {
                    const temp = ['Select all'];

                    for (const item of res.data.GetSiteIsMeter) {
                        //@ts-ignore
                        temp.push(item?.SiteId);
                    }

                    //@ts-ignore
                    setListSite([...new Set(temp)]);

                    //@ts-ignore
                    setSiteData([...res.data.GetSiteIsMeter]);
                }
            })
            .catch((err) => console.error(err));

        if (
            currentSiteReport !== '' &&
            currentSiteReport !== null &&
            currentSiteReport !== undefined
        ) {
            //@ts-ignore
            setChoiceSite([currentSiteReport]);

            setLoading(true);

            getQuantityDay({
                siteid: currentSiteReport,
                start: startDate?.getTime().toString(),
                end: endDate?.getTime().toString(),
            })
                .then((res) => {
                    const temp = [];

                    if (res?.data?.GetQuantityDaily) {
                        const obj = {
                            siteid: currentSiteReport,
                            data: res?.data?.GetQuantityDaily,
                        };
                        temp.push(obj);
                    }

                    //@ts-ignore
                    setData([...temp]);
                    renderTable(temp);
                    setLoading(false);
                })
                .catch((err) => console.error(err));
        }
    }, []);

    const onStartDateChanged = (e: any) => {
        const date = new Date(e.currentTarget.value);
        if (!isNaN(date.getTime())) {
            setStartDate(date);
        }
    };

    const onEndDateChanged = (e: any) => {
        const date = new Date(e.currentTarget.value);
        if (!isNaN(date.getTime())) {
            setEndDate(date);
        }
    };

    const onChoiceSiteChanged = (e: any) => {
        //@ts-ignore
        setChoiceSite([...e]);
    };

    const onChoiceChannelChanged = (e: any) => {
        //@ts-ignore
        setChoiceChannel([...e]);

        setIsPressureChannel(false);
        setIsFlowChannel(false);
        setIsQuantityChannel(false);
        setIsIndexChannel(false);

        for (const item of e) {
            if (item === 'Ap Luc') {
                setIsPressureChannel(true);
            } else if (item === 'Luu Luong') {
                setIsFlowChannel(true);
            } else if (item === 'San Luong') {
                setIsQuantityChannel(true);
            } else if (item === 'Luy Ke') {
                setIsIndexChannel(true);
            }
        }

        //renderTable(data);
    };

    const onViewClicked = async () => {
        let isAllowStartDate = true;
        let isAllowEndDate = true;
        let isAllowChoiceSite = true;
        let isAllowChoiceChannel = true;

        if (choiceSite.length === 0) {
            setErrorChoiceSite('Chưa chọn điểm đo !!!');
            isAllowChoiceSite = false;
        } else {
            setErrorChoiceSite('');
            isAllowChoiceSite = true;
        }
        if (choiceChannel.length === 0) {
            setErrorChoiceChannel('Chưa chọn kênh !!!');
            isAllowChoiceChannel = false;
        } else {
            setErrorChoiceChannel('');
            isAllowChoiceChannel = true;
        }
        if (startDate === null) {
            setErrorStartDate('Thời gian bắt đầu chưa có giá trị !!!');
            isAllowStartDate = false;
        } else {
            setErrorStartDate('');
            isAllowStartDate = true;
        }
        if (endDate === null) {
            setErrorEndDate('Thời gian kết thúc chưa có giá trị !!!');
            isAllowEndDate = false;
        } else {
            setErrorEndDate('');
            isAllowEndDate = true;
        }

        if (
            isAllowStartDate &&
            isAllowEndDate &&
            isAllowChoiceSite &&
            isAllowChoiceChannel
        ) {
            setLoading(true);

            const res = [];
            if (choiceSite[0] === 'Select all') {
                for (const site of siteData) {
                    const temp = await getQuantityDay({
                        //@ts-ignore
                        siteid: site.SiteId,
                        start: startDate?.getTime().toString(),
                        end: endDate?.getTime().toString(),
                    });

                    if (temp?.data?.GetQuantityDaily) {
                        const obj = {
                            //@ts-ignore
                            siteid: site.SiteId,
                            data: temp?.data?.GetQuantityDaily,
                        };
                        res.push(obj);
                    }
                }
                //@ts-ignore
                setData([...res]);
                renderTable(res);
                setLoading(false);
            } else {
                for (const site of choiceSite) {
                    const temp = await getQuantityDay({
                        siteid: site,
                        start: startDate?.getTime().toString(),
                        end: endDate?.getTime().toString(),
                    });

                    if (temp?.data?.GetQuantityDaily) {
                        const obj = {
                            siteid: site,
                            data: temp?.data?.GetQuantityDaily,
                        };
                        res.push(obj);
                    }
                }

                //@ts-ignore
                setData([...res]);
                renderTable(res);
                setLoading(false);
            }
        }
    };

    const renderHeader = (data: any) => {
        setContentHeader(null);

        const content = [];

        let totalMerger = 0;

        const contentSite = [];
        const contentChannel = [];
        const contentUnit = [];

        for (const item of data) {
            let mergeCol = 0;

            if (isPressureChannel == true) {
                mergeCol += 3;
                totalMerger += 3;
            }
            if (isFlowChannel === true) {
                mergeCol += 3;
                totalMerger += 3;
            }
            if (isIndexChannel === true) {
                mergeCol += 1;
                totalMerger += 1;
            }
            if (isQuantityChannel === true) {
                mergeCol += 1;
                totalMerger += 1;
            }

            //@ts-ignore
            const findSite = siteData.find((el) => el.SiteId === item.siteid);

            if (findSite !== undefined) {
                contentSite.push(
                    <Table.Th colSpan={mergeCol} key={uuid()}>
                        <Center>
                            {/* @ts-ignore */}
                            <Text fw="bold">{findSite.Location}</Text>
                        </Center>
                    </Table.Th>,
                );

                contentChannel.push(
                    <Fragment key={uuid()}>
                        {isPressureChannel && (
                            <Table.Th colSpan={3} key={uuid()}>
                                <Center>
                                    <Text fw="bold">Áp lực</Text>
                                </Center>
                            </Table.Th>
                        )}
                        {isFlowChannel && (
                            <Table.Th colSpan={3} key={uuid()}>
                                <Center>
                                    <Text fw="bold">Lưu lượng thuận</Text>
                                </Center>
                            </Table.Th>
                        )}
                        {isQuantityChannel && (
                            <Table.Th key={uuid()}>
                                <Center>
                                    <Text fw="bold">Sản lượng</Text>
                                </Center>
                            </Table.Th>
                        )}
                        {isIndexChannel && (
                            <Table.Th key={uuid()}>
                                <Center>
                                    <Text fw="bold">Chỉ số lũy kế</Text>
                                </Center>
                            </Table.Th>
                        )}
                    </Fragment>,
                );

                contentUnit.push(
                    <Fragment key={uuid()}>
                        {isPressureChannel && (
                            <>
                                <Table.Th key={uuid()}>
                                    <Center>
                                        <Text>Min (m)</Text>
                                    </Center>
                                </Table.Th>
                                <Table.Th key={uuid()}>
                                    <Center>
                                        <Text>Max (m)</Text>
                                    </Center>
                                </Table.Th>
                                <Table.Th key={uuid()}>
                                    <Center>
                                        <Text>Avg (m)</Text>
                                    </Center>
                                </Table.Th>
                            </>
                        )}
                        {isFlowChannel && (
                            <>
                                <Table.Th key={uuid()}>
                                    <Center>
                                        <Text>Min (m3/h)</Text>
                                    </Center>
                                </Table.Th>
                                <Table.Th key={uuid()}>
                                    <Center>
                                        <Text>Max (m3/h)</Text>
                                    </Center>
                                </Table.Th>
                                <Table.Th key={uuid()}>
                                    <Center>
                                        <Text>Avg (m3/h)</Text>
                                    </Center>
                                </Table.Th>
                            </>
                        )}
                        {isQuantityChannel && (
                            <Table.Th key={uuid()}>
                                <Center>
                                    <Text>(m3)</Text>
                                </Center>
                            </Table.Th>
                        )}

                        {isIndexChannel && (
                            <Table.Th key={uuid()}>
                                <Center>
                                    <Text>(m3)</Text>
                                </Center>
                            </Table.Th>
                        )}
                    </Fragment>,
                );
            }
        }

        content.push(
            <Fragment key={uuid()}>
                <Table.Tr>
                    <Table.Th colSpan={totalMerger}>
                        <Center>
                            <Text tt="uppercase" fw="bold">
                                Sản Lượng Ngày Của Các Điểm Đo
                            </Text>
                        </Center>
                    </Table.Th>
                </Table.Tr>
                <Table.Tr>
                    <Table.Th colSpan={totalMerger}>
                        <Center>
                            <Text tt="uppercase" fw="bold">
                                Từ ngày{' '}
                                {convertDateToStringNotTimeForTitle(startDate)}{' '}
                                đến ngày{' '}
                                {convertDateToStringNotTimeForTitle(endDate)}{' '}
                                (06: 00)
                            </Text>
                        </Center>
                    </Table.Th>
                </Table.Tr>
                <Table.Tr>
                    <Table.Th colSpan={totalMerger}></Table.Th>
                </Table.Tr>
                <Table.Tr style={{ background: '#3498db' }}>
                    <Table.Th rowSpan={3}>
                        <Center>
                            <Text fw="bold">Thời gian</Text>
                        </Center>
                    </Table.Th>
                    {contentSite}
                </Table.Tr>
                <Table.Tr style={{ background: '#3498db' }}>
                    {contentChannel}
                </Table.Tr>
                <Table.Tr>{contentUnit}</Table.Tr>
            </Fragment>,
        );

        //@ts-ignore
        setContentHeader([...content]);
    };

    const renderDataBody = (data: any, index: any) => {
        const content = [];

        for (let i = 0; i < data.length; i++) {
            const row = data[i].data[index];
            content.push(
                <Fragment key={uuid()}>
                    {isPressureChannel && (
                        <>
                            <Table.Td key={uuid()}>
                                <Center>
                                    <Text>
                                        {row?.MinPressure
                                            ? row.MinPressure.toFixed(2)
                                            : ''}
                                    </Text>
                                </Center>
                            </Table.Td>
                            <Table.Td key={uuid()}>
                                <Center>
                                    <Text>
                                        {row?.MaxPressure
                                            ? row.MaxPressure.toFixed(2)
                                            : ''}
                                    </Text>
                                </Center>
                            </Table.Td>
                            <Table.Td key={uuid()}>
                                <Center>
                                    <Text>
                                        {row?.AvgPressure
                                            ? row.AvgPressure.toFixed(2)
                                            : ''}
                                    </Text>
                                </Center>
                            </Table.Td>
                        </>
                    )}
                    {isFlowChannel && (
                        <>
                            <Table.Td key={uuid()}>
                                <Center>
                                    <Text>
                                        {row?.MinFlow
                                            ? row.MinFlow.toFixed(2)
                                            : ''}
                                    </Text>
                                </Center>
                            </Table.Td>
                            <Table.Td key={uuid()}>
                                <Center>
                                    <Text>
                                        {row?.MaxFlow
                                            ? row.MaxFlow.toFixed(2)
                                            : ''}
                                    </Text>
                                </Center>
                            </Table.Td>
                            <Table.Td key={uuid()}>
                                <Center>
                                    <Text>
                                        {row?.AvgFlow
                                            ? row.AvgFlow.toFixed(2)
                                            : ''}
                                    </Text>
                                </Center>
                            </Table.Td>
                        </>
                    )}
                    {isQuantityChannel && (
                        <Table.Td key={uuid()}>
                            <Center>
                                <Text>
                                    {row?.Quantity
                                        ? row.Quantity.toFixed(2)
                                        : ''}
                                </Text>
                            </Center>
                        </Table.Td>
                    )}
                    {isIndexChannel && (
                        <Table.Td key={uuid()}>
                            <Center>
                                <Text>
                                    {row?.Index
                                        ? row.Index.toFixed(2)
                                        : ''}
                                </Text>
                            </Center>
                        </Table.Td>
                    )}
                </Fragment>,
            );
        }

        return content;
    };

    const renderBody = (data: any) => {
        setContentTable(null);

        if (!data || data.length === 0) {
            return;
        }

        const content = [];

        for (let i = 0; i < data[0].data.length; i++) {
            content.push(
                //@ts-ignore
                <Table.Tr key={uuid()}>
                    <Table.Td>
                        <Center>
                            <Text>
                                {convertDateToStringNotTimeForTitle(
                                    new Date(data[0].data[i].TimeStamp),
                                )}
                            </Text>
                        </Center>
                    </Table.Td>
                    {renderDataBody(data, i)}
                </Table.Tr>,
            );
        }

        const contentRowTotal = [];

        for (const item of data) {
            let totalQuantity = 0;

            for (const el of item.data) {
                totalQuantity += el.Quantity;
            }

            if (isPressureChannel == true) {
                contentRowTotal.push(
                    <Table.Td colSpan={3} key={uuid()}></Table.Td>,
                );
            }
            if (isFlowChannel === true) {
                contentRowTotal.push(
                    <Table.Td colSpan={3} key={uuid()}></Table.Td>,
                );
            }
            if (isQuantityChannel === true) {
                contentRowTotal.push(
                    <Table.Td key={uuid()}>
                        <Center>
                            <Text fw="bold">{totalQuantity.toFixed(2)}</Text>
                        </Center>
                    </Table.Td>,
                );
            }
            if (isIndexChannel === true) {
                contentRowTotal.push(<Table.Td key={uuid()}></Table.Td>);
            }
        }
        const totalContent = (
            <Table.Tr key="total">
                <Table.Td style={{ background: '#3498db' }}>
                    <Center>
                        <Text fw="bold">Tổng sản lượng</Text>
                    </Center>
                </Table.Td>
                {contentRowTotal}
            </Table.Tr>
        );

        content.push(totalContent);

        //@ts-ignore
        setContentTable([...content]);
    };

    const renderTable = (data: any) => {
        const sorted = sortByFixedSiteOrder(data, (item: any) => {
            //@ts-ignore
            const findSite = siteData.find((el) => el.SiteId === item.siteid);
            //@ts-ignore
            return findSite?.Location;
        });

        renderHeader(sorted);
        renderBody(sorted);
    };

    const onExportExcelClicked = () => {
        const tableElement = tableRef.current;

        // Convert the HTML table to a worksheet
        const worksheet = XLSX.utils.table_to_sheet(tableElement);

        // Create a new workbook and append the worksheet
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            //@ts-ignore
            `Tổng hợp SLXS ngày`,
        );

        // Generate the Excel file and prompt download
        const excelBuffer = XLSX.write(workbook, {
            bookType: 'xlsx',
            type: 'array',
        });

        const blob = new Blob([excelBuffer], {
            type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });

        // Create a URL for the blob and trigger a download
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `San_Luong_Theo_Ngay_Tu_${convertDateToStringNotTimeForTitle(
            startDate,
        )}_Den_${convertDateToStringNotTimeForTitle(endDate)}.xlsx`;
        document.body.appendChild(a);
        a.click();

        // Clean up by removing the temporary anchor element
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
    };

    return (
        <Grid>
            <Grid.Col span={{ base: 12, md: 3 }}>
                <MultiSelect
                    checkIconPosition="right"
                    label="Chọn điểm đo"
                    placeholder="Chọn điểm đo"
                    renderOption={renderMultiSelectOption}
                    data={listSite}
                    defaultValue={currentSiteReport ? [currentSiteReport] : []}
                    searchable
                    onChange={onChoiceSiteChanged}
                    error={errorChoiceSite}
                />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
                <MultiSelect
                    checkIconPosition="right"
                    label="Chọn loại kênh"
                    placeholder="Chọn loại kênh"
                    data={['Ap Luc', 'Luu Luong', 'San Luong', 'Luy Ke']}
                    searchable
                    defaultValue={[
                        'Ap Luc',
                        'Luu Luong',
                        'San Luong',
                        'Luy Ke',
                    ]}
                    onChange={onChoiceChannelChanged}
                    error={errorChoiceChannel}
                />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
                <div>
                    <label
                        htmlFor="startDate"
                        style={{ fontWeight: 500, fontSize: '.9rem' }}
                    >
                        Chọn thời gian bắt đầu
                    </label>
                </div>
                <div>
                    <input
                        type="date"
                        id="startDate"
                        //@ts-ignore
                        value={convertDateToDateInput(startDate)}
                        style={{
                            width: '100%',
                            outline: 'none',
                            padding: '5px',
                            backgroundColor:
                                'light-dark(var(--mantine-color-white), (var(--namtine-color-dark-6)))',
                            border: '.5px solid light-dark(rgb(118, 118, 118), rgb(133, 133, 133))',
                            borderRadius: 'var(--_input-radius)',
                        }}
                        onChange={onStartDateChanged}
                    />
                </div>
                <div>
                    <Text c="red" size=".5rem">
                        {errorStartDate}
                    </Text>
                </div>
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 3 }}>
                <div>
                    <label
                        htmlFor="startDate"
                        style={{ fontWeight: 500, fontSize: '.9rem' }}
                    >
                        Chọn thời gian kết thúc
                    </label>
                </div>
                <div>
                    <input
                        type="date"
                        id="endDate"
                        //@ts-ignore
                        value={convertDateToDateInput(endDate)}
                        style={{
                            width: '100%',
                            outline: 'none',
                            padding: '5px',
                            backgroundColor:
                                'light-dark(var(--mantine-color-white), (var(--namtine-color-dark-6)))',
                            border: '.5px solid light-dark(rgb(118, 118, 118), rgb(133, 133, 133))',
                            borderRadius: 'var(--_input-radius)',
                        }}
                        onChange={onEndDateChanged}
                    />
                </div>
                <div>
                    <Text c="red" size=".5rem">
                        {errorEndDate}
                    </Text>
                </div>
            </Grid.Col>
            <Grid.Col span={{ base: 12 }}>
                <Flex
                    justify="center"
                    align="flex-end"
                    style={{ height: '100%' }}
                    gap="sm"
                >
                    <Button
                        color="green"
                        variant="filled"
                        onClick={onViewClicked}
                        loading={loading}
                    >
                        Xem
                    </Button>
                    <Button
                        color="green"
                        variant="filled"
                        onClick={onExportExcelClicked}
                    >
                        Xuất excel
                    </Button>
                </Flex>
            </Grid.Col>
            <Grid.Col span={{ base: 12 }}>
                <Table.ScrollContainer minWidth={500}>
                    <Table
                        stickyHeader
                        stickyHeaderOffset={0}
                        highlightOnHover
                        withTableBorder
                        withColumnBorders
                        captionSide="top"
                        ref={tableRef}
                    >
                        {contentHeader !== null ? (
                            <Table.Thead>{contentHeader}</Table.Thead>
                        ) : (
                            <></>
                        )}

                        {contentTable !== null ? (
                            <Table.Tbody>{contentTable}</Table.Tbody>
                        ) : (
                            <></>
                        )}
                        {contentTable !== null ? (
                            <Table.Tfoot>
                                <Table.Tr>
                                    <Table.Td colSpan={5}>
                                        <Text c="red" fw={500}>
                                            Ghi chú: Dữ liệu ngày tính từ 6h
                                            sáng hôm trước đến 6h sáng hôm sau.
                                        </Text>{' '}
                                    </Table.Td>
                                </Table.Tr>
                            </Table.Tfoot>
                        ) : (
                            <></>
                        )}
                    </Table>
                </Table.ScrollContainer>
            </Grid.Col>
        </Grid>
    );
};

export default QuantityDayComponent;

const { 
    Client, 
    GatewayIntentBits, 
    EmbedBuilder, 
    ActionRowBuilder, 
    ButtonBuilder, 
    ButtonStyle, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle,
    PermissionsBitField
} = require('discord.js');

// --- الإعدادات والـ IDs ---
// التوكن يُقرأ من متغير بيئة (Environment Variable) وليس مكتوباً هنا مباشرة.
// في لوحة Discloud: اذهب لتطبيقك > Variables > أضف متغير باسم TOKEN وضع فيه توكن البوت.
const TOKEN = process.env.TOKEN;

if (!TOKEN) {
    console.error("❌ لم يتم العثور على متغير البيئة TOKEN. أضفه من لوحة Discloud (تبويب Variables) قبل تشغيل البوت.");
    process.exit(1);
}

// IDs الرتب
const ROLE_WATCHTOWER_ID = "1381744511021219970";
const ROLE_ADMIN_ID = "1381746122841784361";
const ROLE_HEAD_ADMIN_ID = "1439623795768950805";

// IDs الرومات
const CHANNEL_REPORTS_ID = "1381753261006000232";          // روم الإبلاغات (الروم الرئيسي)
const CHANNEL_STATUS_ID = "1529591591973425194";           // روم حالة البلاغ
const CHANNEL_ADMIN_DEAL_ID = "1529591364449210571";       // روم التعامل مع الادمنز (الهيد أدمن)
const CHANNEL_RECEIVE_REPORTS_ID = "1529591486218240291";  // روم استقبال البلاغات (الأدمنز)
const CHANNEL_LOG_REPORTS_ID = "1529591697997172838";      // روم سجل البلاغات
const CHANNEL_LOG_DEALS_ID = "1529591756965019738";        // روم سجل التعاملات

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

// --- 1. عند تشغيل البوت ---
client.once('ready', () => {
    console.log(`🤖 البوت جاهز ويعمل باسم: ${client.user.tag}`);
});

// --- 2. التعامل مع التفاعلات (Interactions) ---
client.on('interactionCreate', async (interaction) => {

    // --- A. التعامل مع الضغط على الأزرار ---
    if (interaction.isButton()) {
        const { customId, member, guild } = interaction;

        // 1. أزرار إرسال البلاغ من قبل الـ Watchtower
        if (customId === 'btn_general_report' || customId === 'btn_admin_report') {
            if (!member.roles.cache.has(ROLE_WATCHTOWER_ID)) {
                return interaction.reply({ content: '❌ ليس لديك صلاحية لاستخدام نظام الإبلاغ (تتطلب رتبة Watchtower).', ephemeral: true });
            }

            if (customId === 'btn_general_report') {
                const modal = new ModalBuilder()
                    .setCustomId('modal_general_report')
                    .setTitle('الإبلاغ العام');

                const input1 = new TextInputBuilder().setCustomId('reporter_name').setLabel('اسمك').setStyle(TextInputStyle.Short).setRequired(true);
                const input2 = new TextInputBuilder().setCustomId('offender_name').setLabel('اسم المخالف').setStyle(TextInputStyle.Short).setRequired(true);
                const input3 = new TextInputBuilder().setCustomId('is_admin').setLabel('هل المخالف أدمن؟').setPlaceholder('اكتب (نعم) أو (لا)').setStyle(TextInputStyle.Short).setMaxLength(3).setRequired(true);
                const input4 = new TextInputBuilder().setCustomId('problem').setLabel('المشكلة').setStyle(TextInputStyle.Paragraph).setRequired(true);

                modal.addComponents(
                    new ActionRowBuilder().addComponents(input1),
                    new ActionRowBuilder().addComponents(input2),
                    new ActionRowBuilder().addComponents(input3),
                    new ActionRowBuilder().addComponents(input4)
                );
                await interaction.showModal(modal);
            } else if (customId === 'btn_admin_report') {
                const modal = new ModalBuilder()
                    .setCustomId('modal_admin_report')
                    .setTitle('الإبلاغ على أدمن');

                const input1 = new TextInputBuilder().setCustomId('reporter_name').setLabel('اسمك').setStyle(TextInputStyle.Short).setRequired(true);
                const input2 = new TextInputBuilder().setCustomId('offender_name').setLabel('اسم الأدمن المخالف').setStyle(TextInputStyle.Short).setRequired(true);
                const input3 = new TextInputBuilder().setCustomId('problem').setLabel('المشكلة').setStyle(TextInputStyle.Paragraph).setRequired(true);

                modal.addComponents(
                    new ActionRowBuilder().addComponents(input1),
                    new ActionRowBuilder().addComponents(input2),
                    new ActionRowBuilder().addComponents(input3)
                );
                await interaction.showModal(modal);
            }
        }

        // 2. أزرار التحكم من قبل الإدارة (المرحلة الأولى)
        else if (customId.startsWith('btn_will_handle_') || customId.startsWith('btn_will_verify_')) {
            await interaction.deferReply({ ephemeral: true });
            const parts = customId.split('_');
            const reporterId = parts[3];
            const statusMsgId = parts[4];
            const timestamp = parts[5];
            
            const createdAt = new Date(parseInt(timestamp));
            const now = new Date();
            const speedSeconds = Math.floor((now - createdAt) / 1000);

            const statusChannel = guild.channels.cache.get(CHANNEL_STATUS_ID);
            let statusMsg;
            if (statusChannel) {
                try { statusMsg = await statusChannel.messages.fetch(statusMsgId); } catch (e) {}
            }

            if (customId.startsWith('btn_will_handle_')) {
                // تحديث روم حالة البلاغ
                if (statusMsg) {
                    const embed = EmbedBuilder.from(statusMsg.embeds[0])
                        .setColor('Green')
                        .spliceFields(3, 1, { name: 'الحالة الحالية', value: `✅ **تم التعامل بواسطة ${interaction.user}**`, inline: false });
                    await statusMsg.edit({ embeds: [embed] });
                }

                // رسالة بالخاص للمُبلغ
                try {
                    const reporter = await guild.members.fetch(reporterId);
                    if (reporter) await reporter.send("✅ **تم التعامل مع بلاغك بنجاح من قبل الإدارة. شكراً لك!**");
                } catch (e) {}

                // سجل التعاملات
                const logDealsChannel = guild.channels.cache.get(CHANNEL_LOG_DEALS_ID);
                if (logDealsChannel) {
                    const embedDeal = new EmbedBuilder()
                        .setTitle('⚡ سجل التعامل مع بلاغ')
                        .setColor('Green')
                        .addFields(
                            { name: 'الإداري المتعامل', value: `${interaction.user}`, inline: true },
                            { name: 'سرعة الاستجابة', value: `${speedSeconds} ثانية`, inline: true },
                            { name: 'النتيجة', value: 'تم التعامل مباشرة', inline: false }
                        )
                        .setTimestamp();
                    await logDealsChannel.send({ embeds: [embedDeal] });
                }

                // تعطيل الأزرار
                const disabledRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('disabled_1').setLabel('تم التعامل').setStyle(ButtonStyle.Success).setDisabled(true)
                );
                await interaction.message.edit({ components: [disabledRow] });
                await interaction.followup.send({ content: '✅ تم تسجيل حالة "تم التعامل" وتحديث البلاغ.', ephemeral: true });

            } else if (customId.startsWith('btn_will_verify_')) {
                // تحديث روم حالة البلاغ
                if (statusMsg) {
                    const embed = EmbedBuilder.from(statusMsg.embeds[0])
                        .setColor('Orange')
                        .spliceFields(3, 1, { name: 'الحالة الحالية', value: `🔍 **يتم التأكد من المشكلة بواسطة ${interaction.user}**`, inline: false });
                    await statusMsg.edit({ embeds: [embed] });
                }

                // تغيير الأزرار للخيارات الجديدة
                const secondRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`btn_ver_handle_${reporterId}_${statusMsgId}_${timestamp}`).setLabel('تم التأكد وسيتم التعامل').setStyle(ButtonStyle.Success),
                    new ButtonBuilder().setCustomId(`btn_ver_ignore_${reporterId}_${statusMsgId}_${timestamp}`).setLabel('تم التأكد ولن يتم التعامل').setStyle(ButtonStyle.Danger)
                );
                await interaction.message.edit({ components: [secondRow] });
                await interaction.followup.send({ content: '⏳ تم تغيير حالة البلاغ إلى "جارٍ التأكد".', ephemeral: true });
            }
        }

        // 3. أزرار التحكم من قبل الإدارة (المرحلة الثانية)
        else if (customId.startsWith('btn_ver_handle_') || customId.startsWith('btn_ver_ignore_')) {
            await interaction.deferReply({ ephemeral: true });
            const parts = customId.split('_');
            const reporterId = parts[3];
            const statusMsgId = parts[4];
            const timestamp = parts[5];

            const createdAt = new Date(parseInt(timestamp));
            const now = new Date();
            const totalSeconds = Math.floor((now - createdAt) / 1000);

            const statusChannel = guild.channels.cache.get(CHANNEL_STATUS_ID);
            let statusMsg;
            if (statusChannel) {
                try { statusMsg = await statusChannel.messages.fetch(statusMsgId); } catch (e) {}
            }

            if (customId.startsWith('btn_ver_handle_')) {
                if (statusMsg) {
                    const embed = EmbedBuilder.from(statusMsg.embeds[0])
                        .setColor('Green')
                        .spliceFields(3, 1, { name: 'الحالة الحالية', value: `✅ **تم التأكد والتعامل بواسطة ${interaction.user}**`, inline: false });
                    await statusMsg.edit({ embeds: [embed] });
                }

                try {
                    const reporter = await guild.members.fetch(reporterId);
                    if (reporter) await reporter.send("✅ **تم التأكد من مشكلتك وتم التعامل مع البلاغ بنجاح.**");
                } catch (e) {}

                const logDealsChannel = guild.channels.cache.get(CHANNEL_LOG_DEALS_ID);
                if (logDealsChannel) {
                    const embedDeal = new EmbedBuilder()
                        .setTitle('⚡ سجل التعامل مع بلاغ (بعد التأكد)')
                        .setColor('Green')
                        .addFields(
                            { name: 'الإداري المتعامل', value: `${interaction.user}`, inline: true },
                            { name: 'الوقت الإجمالي', value: `${totalSeconds} ثانية`, inline: true },
                            { name: 'النتيجة', value: 'تم التأكد وإغلاق البلاغ بالتعامل', inline: false }
                        )
                        .setTimestamp();
                    await logDealsChannel.send({ embeds: [embedDeal] });
                }

            } else if (customId.startsWith('btn_ver_ignore_')) {
                if (statusMsg) {
                    const embed = EmbedBuilder.from(statusMsg.embeds[0])
                        .setColor('Red')
                        .spliceFields(3, 1, { name: 'الحالة الحالية', value: `❌ **تم التأكد ولن يتم التعامل (مرفوض) بواسطة ${interaction.user}**`, inline: false });
                    await statusMsg.edit({ embeds: [embed] });
                }

                try {
                    const reporter = await guild.members.fetch(reporterId);
                    if (reporter) await reporter.send("❌ **تم التأكد من البلاغ وتبين أنه لا يستدعي إجراء أو أنه غير صحيح، فلن يتم التعامل.**");
                } catch (e) {}

                const logDealsChannel = guild.channels.cache.get(CHANNEL_LOG_DEALS_ID);
                if (logDealsChannel) {
                    const embedDeal = new EmbedBuilder()
                        .setTitle('⚡ سجل التعامل مع بلاغ (مرفوض)')
                        .setColor('Red')
                        .addFields(
                            { name: 'الإداري المتعامل', value: `${interaction.user}`, inline: true },
                            { name: 'الوقت الإجمالي', value: `${totalSeconds} ثانية`, inline: true },
                            { name: 'النتيجة', value: 'تم التأكد ولن يتم التعامل', inline: false }
                        )
                        .setTimestamp();
                    await logDealsChannel.send({ embeds: [embedDeal] });
                }
            }

            const disabledRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('disabled_2').setLabel('مغلق').setStyle(ButtonStyle.Secondary).setDisabled(true)
            );
            await interaction.message.edit({ components: [disabledRow] });
            await interaction.followup.send({ content: '✅ تم تحديث البلاغ وإغلاقه بنجاح.', ephemeral: true });
        }
    }

    // --- B. التعامل مع تعبئة النماذج (Modals) ---
    if (interaction.isModalSubmit()) {
        const { customId, guild, user } = interaction;

        if (customId === 'modal_general_report' || customId === 'modal_admin_report') {
            await interaction.deferReply({ ephemeral: true });

            const reporterName = interaction.fields.getTextInputValue('reporter_name');
            const offenderName = interaction.fields.getTextInputValue('offender_name');
            const problem = interaction.fields.getTextInputValue('problem');
            
            let isAdminText = "لا";
            if (customId === 'modal_general_report') {
                isAdminText = interaction.fields.getTextInputValue('is_admin');
            } else {
                isAdminText = "نعم";
            }

            const isOffenderAdmin = ["نعم", "yes", "true"].includes(isAdminText.trim().toLowerCase()) || customId === 'modal_admin_report';
            const reportType = customId === 'modal_admin_report' ? 'إبلاغ على أدمن' : 'إبلاغ عام';

            // تحديد الروم والمنشن المناسبين
            const targetChannelId = isOffenderAdmin ? CHANNEL_ADMIN_DEAL_ID : CHANNEL_RECEIVE_REPORTS_ID;
            const pingRoles = isOffenderAdmin ? `<@&${ROLE_HEAD_ADMIN_ID}>` : `<@&${ROLE_ADMIN_ID}> <@&${ROLE_HEAD_ADMIN_ID}>`;

            const statusChannel = guild.channels.cache.get(CHANNEL_STATUS_ID);
            const targetChannel = guild.channels.cache.get(targetChannelId);
            const logReportsChannel = guild.channels.cache.get(CHANNEL_LOG_REPORTS_ID);

            // 1. إرسال إلى روم حالة البلاغ
            const embedStatus = new EmbedBuilder()
                .setTitle('📊 حالة البلاغ')
                .setColor('Gold')
                .addFields(
                    { name: 'المُبَلّغ', value: `${user} (${reporterName})`, inline: true },
                    { name: 'المخالف', value: offenderName, inline: true },
                    { name: 'نوع البلاغ', value: reportType, inline: true },
                    { name: 'الحالة الحالية', value: '🟡 لم يتم التعامل', inline: false }
                )
                .setTimestamp();

            const statusMsg = await statusChannel.send({ embeds: [embedStatus] });
            const timestamp = Date.now();

            // 2. إرسال إلى روم الإدارة المخصص مع الأزرار
            const embedAdmin = new EmbedBuilder()
                .setTitle(`🚨 بلاغ جديد: ${reportType}`)
                .setColor('Red')
                .addFields(
                    { name: 'المُبَلّغ', value: `${user} (الاسم: ${reporterName})`, inline: false },
                    { name: 'المخالف', value: offenderName, inline: false },
                    { name: 'هل المخالف أدمن؟', value: isOffenderAdmin ? 'نعم' : 'لا', inline: false },
                    { name: 'المشكلة', value: problem, inline: false }
                )
                .setFooter({ text: `ID البلاغ: ${statusMsg.id}` })
                .setTimestamp();

            const actionRow = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`btn_will_handle_${user.id}_${statusMsg.id}_${timestamp}`).setLabel('سيتم التعامل').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`btn_will_verify_${user.id}_${statusMsg.id}_${timestamp}`).setLabel('سيتم التأكد من المشكلة').setStyle(ButtonStyle.Secondary)
            );

            await targetChannel.send({ content: `🔔 ${pingRoles}`, embeds: [embedAdmin], components: [actionRow] });

            // 3. سجل البلاغات العامة
            if (logReportsChannel) {
                const embedLog = new EmbedBuilder()
                    .setTitle('📝 سجل بلاغ جديد')
                    .setColor('Blue')
                    .addFields(
                        { name: 'صاحب البلاغ', value: `${user}`, inline: true },
                        { name: 'المخالف', value: offenderName, inline: true },
                        { name: 'المشكلة', value: problem, inline: false }
                    )
                    .setTimestamp();
                await logReportsChannel.send({ embeds: [embedLog] });
            }

            await interaction.followup.send({ content: '✅ تم إرسال بلاغك للإدارة بنجاح!', ephemeral: true });
        }
    }
});

// --- 3. أمر تشغيل اللوحة !setup_report ---
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    if (message.content === '!setup_report') {
        if (!message.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
            return message.reply('❌ هذا الأمر يتطلب صلاحية الأدمن.');
        }

        const channel = message.guild.channels.cache.get(CHANNEL_REPORTS_ID);
        if (!channel) return message.reply('❌ لم يتم العثور على روم الإبلاغات!');

        const embed = new EmbedBuilder()
            .setTitle('🛡️ نظام الإبلاغات')
            .setDescription('إذا واجهتك أي مشكلة أو مخالفة داخل السيرفر، يمكنك التقديم من خلال الأزرار بالأسفل.\n\n⚠️ ملاحظة: النظام مخصص فقط لأعضاء الـ Watchtower.')
            .setColor('Blue')
            .setFooter({ text: 'اختر نوع الإبلاغ للبدء في تعبئة البيانات' });

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('btn_general_report').setLabel('الإبلاغ العام').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('btn_admin_report').setLabel('الإبلاغ على أدمن').setStyle(ButtonStyle.Primary)
        );

        await channel.send({ embeds: [embed], components: [row] });
        await message.reply('✅ تم إرسال لوحة الإبلاغات بنجاح!');
    }
});

client.login(TOKEN);
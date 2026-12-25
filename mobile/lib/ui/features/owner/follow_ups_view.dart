import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../../data/repositories/demo_repository.dart';
import '../../core/widgets.dart';

class FollowUpsView extends StatefulWidget {
  const FollowUpsView({super.key, required this.repository});
  final GymRepository repository;

  @override
  State<FollowUpsView> createState() => _FollowUpsViewState();
}

class _FollowUpsViewState extends State<FollowUpsView> {
  GymSnapshot? _snapshot;
  bool _loading = true;
  String _lang = 'auto';
  final Set<String> _sent = {};

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _snapshot = await widget.repository.getGymSnapshot();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _offer(DemoRepository demo) async {
    var draft='';
    final message=await showDialog<String>(context:context,builder:(c)=>AlertDialog(
      title:const Text('Gym offer'),
      content:SingleChildScrollView(child:Column(mainAxisSize:MainAxisSize.min,children:[
        Text('Only ${demo.offerAudience} opted-in members. One demo offer per person per day.'),
        const SizedBox(height:12),
        TextField(autofocus:true,maxLength:160,maxLines:3,onChanged:(v)=>draft=v,decoration:const InputDecoration(hintText:'Bring a friend this Saturday for a free visit.'))
      ])),
      actions:[TextButton(onPressed:()=>Navigator.pop(c),child:const Text('Cancel')),FilledButton(onPressed:()=>Navigator.pop(c,draft),child:const Text('Add to demo inboxes'))]));
    if(message==null||!mounted)return;
    try{
      final count=await demo.offer(message);
      if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text(count==0?'No eligible members left today.':'Added to $count demo inboxes.')));
    }catch(e){
      if(mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content:Text(e.toString())));
    }
  }
  String _msg(String purpose, MemberRecord m, String gymName) {
    final first = m.fullName.split(' ').first;
    final hi = _lang == 'hi' || (_lang == 'auto' && m.preferredLang == 'hi');
    final end = formatDateShort(m.endDate);
    final grace = formatDateShort(m.pass.graceDeadline);
    final due = formatINR(m.duePaise);
    if (hi) {
      return switch (purpose) {
        'GRACE' => 'Hi $first, aapka $gymName pass grace period mein hai ($grace tak). Please renew kar lein taaki QR pass lock na ho.',
        'EXPIRY' => 'Namaste $first ji, $gymName mein aapki membership $end tak valid hai. Direct UPI ya desk par renew kar lein.',
        'DUES' => 'Hi $first, $gymName par aapka $due instalment pending hai. Please reception par confirm kar lein.',
        _ => 'Hi $first, phir se $gymName start karna chahenge? STOP likhkar offers band karein.',
      };
    }
    return switch (purpose) {
      'GRACE' => 'Hi $first, your $gymName pass is in grace period until $grace. Please renew soon.',
      'EXPIRY' => 'Hi $first, your $gymName pass is valid through $end. Renew via Direct UPI or at reception.',
      'DUES' => 'Hi $first, you have a pending instalment of $due at $gymName.',
      _ => 'Hi $first, ready to restart at $gymName? Reply STOP to opt out of offers.',
    };
  }

  @override
  Widget build(BuildContext context) {
    final snap = _snapshot;
    final repo=widget.repository;
    final demo=repo is DemoRepository;
    final queue = <({MemberRecord m, String purpose, String title, bool suppressed})>[];
    if (snap != null) {
      for (final m in snap.members) {
        if (m.pass.state == PassState.grace) {
          queue.add((m: m, purpose: 'GRACE', title: 'Grace period', suppressed: !m.consentService));
        } else if (m.pass.isExpiringSoon) {
          queue.add((m: m, purpose: 'EXPIRY', title: 'Expiring soon', suppressed: !m.consentService));
        } else if (m.pass.state == PassState.expired) {
          queue.add((m: m, purpose: 'LAPSED_OFFER', title: 'Return invite', suppressed: !m.consentOffers));
        }
        if (m.duePaise > 0) {
          queue.add((m: m, purpose: 'DUES', title: 'Pending dues', suppressed: !m.consentService));
        }
      }
    }

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Follow-ups', style: Theme.of(context).textTheme.headlineMedium),
          const SizedBox(height: 4),
          Text(demo?'Preview WhatsApp reminders in the member’s demo inbox. No messages leave this phone.':'Pre-filled WhatsApp messages opened on your phone', style: const TextStyle(fontSize: 13, color: AppColors.inkMuted)),
          const SizedBox(height: 12),
          if(demo&&repo.isOwner)...[
            OutlinedButton.icon(onPressed:()=>_offer(repo),icon:const Icon(Icons.campaign_outlined),label:const Text('Create gym offer')),
            const SizedBox(height:10)
          ],
          SegmentedButton<String>(showSelectedIcon:false,
            segments: const [
              ButtonSegment(value: 'auto', label: Text('Default')),
              ButtonSegment(value: 'hi', label: Text('Hinglish')),
              ButtonSegment(value: 'en', label: Text('English')),
            ],
            selected: {_lang},
            onSelectionChanged: (s) => setState(() => _lang = s.first),
          ),
          const SizedBox(height: 16),
          if (_loading && snap == null)
            const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
          else if (queue.isEmpty)
            const Padding(
              padding: EdgeInsets.all(24),
              child: Center(child: Text('No follow-ups due today', style: TextStyle(color: AppColors.inkMuted))),
            )
          else
            for (final q in queue) ...[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(q.m.fullName, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                          ),
                          StatusDotLabel(state: q.m.pass.state),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(q.title, style: monoStyle(size: 11)),
                      const SizedBox(height: 8),
                      if (q.suppressed)
                        const Text('Suppressed (opted out)', style: TextStyle(fontSize: 13, color: AppColors.expiredText))
                      else ...[
                        Text(_msg(q.purpose, q.m, snap!.gymName), style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary)),
                        const SizedBox(height: 10),
                        FilledButton.icon(
                          style: _sent.contains('${q.m.id}-${q.purpose}')
                              ? FilledButton.styleFrom(backgroundColor: AppColors.activeBg, foregroundColor: AppColors.activeText)
                              : null,
                          onPressed: () async {
                            try {
                            final body = _msg(q.purpose, q.m, snap.gymName);
                            final uri = Uri.parse(buildWaMeUrl(q.m.phone, body));
                            if(!demo && !await launchUrl(uri, mode: LaunchMode.externalApplication))throw 'Could not open WhatsApp.';
                            await widget.repository.logWhatsAppMessage(
                              memberId: q.m.id,
                              purpose: q.purpose,
                              body: body,
                            );
                            if (mounted) setState(() => _sent.add('${q.m.id}-${q.purpose}'));
                            }catch(e){if(context.mounted)ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));}
                          },
                          icon: Icon(_sent.contains('${q.m.id}-${q.purpose}') ? Icons.check : Icons.chat_bubble_outline, size: 16),
                          label: Text(_sent.contains('${q.m.id}-${q.purpose}') ? (demo?'Added to inbox':'Opened and logged') : (demo?'Add to demo inbox':'WhatsApp')),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
            ],
        ],
      ),
    );
  }
}
